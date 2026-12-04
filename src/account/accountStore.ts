import { useCallback, useEffect, useState } from 'react';
import {
  getSupabaseClient,
  isSupabaseConfigured,
} from '../online/supabaseClient.ts';
import {
  getProfileSnapshot,
  hydrateCloudProfile,
  restoreGuestProfileAfterLogout,
  subscribeProfileMutations,
  type PlayerProfile,
} from '../store/profileStore.ts';
import {
  fetchOwnCloudProfile,
  signInWithUsername,
  signOutAccount,
  signUpWithUsername,
  updateAccountDisplayName,
  updateAccountPassword,
  upsertCloudProfile,
  type ServiceResult,
} from './accountService.ts';
import type {
  AccountAuthStatus,
  AccountSyncStatus,
  AccountUser,
} from './accountTypes.ts';

export interface AccountStoreState {
  status: AccountAuthStatus;
  user: AccountUser | null;
  syncStatus: AccountSyncStatus;
  syncError: string | null;
  lastSyncedAt: number | null;
}

const SYNC_DEBOUNCE_MS = 850;
const ONLINE_NAME_KEYS = [
  'paws_online_display_name_v1',
  'paws_online_player_name_v1',
] as const;

let state: AccountStoreState = {
  status: isSupabaseConfigured() ? 'loading' : 'unconfigured',
  user: null,
  syncStatus: 'idle',
  syncError: null,
  lastSyncedAt: null,
};

let initialized = false;
let syncTimer: ReturnType<typeof setTimeout> | null = null;
let pendingSyncProfile: PlayerProfile | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  listeners.forEach((fn) => fn());
}

function setState(patch: Partial<AccountStoreState>): void {
  state = { ...state, ...patch };
  emit();
}

function syncDisplayNameToOnlineLobbies(displayName: string): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  const clean = displayName.trim();
  if (!clean) return;
  for (const key of ONLINE_NAME_KEYS) {
    try {
      window.localStorage.setItem(key, clean);
    } catch {
      // Ignore storage quota errors
    }
  }
}

async function flushPendingSync(): Promise<void> {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  const activeUser = state.user;
  const profileToSync = pendingSyncProfile;
  if (!activeUser || !profileToSync || state.status !== 'authenticated') {
    return;
  }
  pendingSyncProfile = null;
  setState({ syncStatus: 'syncing', syncError: null });

  const res = await upsertCloudProfile(
    activeUser.id,
    activeUser.username,
    activeUser.displayName,
    profileToSync,
  );
  if (res.ok) {
    setState({
      syncStatus: 'synced',
      syncError: null,
      lastSyncedAt: Date.now(),
    });
  } else {
    pendingSyncProfile = profileToSync;
    setState({
      syncStatus: 'error',
      syncError: res.error,
    });
  }
}

function scheduleCloudSync(profile: PlayerProfile): void {
  if (state.status !== 'authenticated' || !state.user) return;
  pendingSyncProfile = profile;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    void flushPendingSync();
  }, SYNC_DEBOUNCE_MS);
}

async function restoreExistingSession(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    setState({ status: 'unconfigured', user: null });
    return;
  }

  try {
    const { data, error } = await client.auth.getSession();
    if (error || !data.session?.user) {
      setState({ status: 'guest', user: null });
      return;
    }

    const authUser = data.session.user;
    const loaded = await fetchOwnCloudProfile(authUser.id);
    if (!loaded.ok) {
      setState({
        status: 'guest',
        user: null,
        syncStatus: 'error',
        syncError: loaded.error,
      });
      return;
    }

    if (loaded.data) {
      hydrateCloudProfile(loaded.data.profile);
      syncDisplayNameToOnlineLobbies(loaded.data.user.displayName);
      setState({
        status: 'authenticated',
        user: loaded.data.user,
        syncStatus: 'synced',
        syncError: null,
        lastSyncedAt: Date.now(),
      });
      return;
    }

    setState({ status: 'guest', user: null });
  } catch {
    setState({ status: 'guest', user: null });
  }
}

function ensureInitialized(): void {
  if (initialized) return;
  initialized = true;

  subscribeProfileMutations((nextProfile) => {
    scheduleCloudSync(nextProfile);
  });

  if (typeof window !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && pendingSyncProfile) {
        void flushPendingSync();
      }
    });
    window.addEventListener('online', () => {
      if (pendingSyncProfile) {
        void flushPendingSync();
      }
    });
  }

  const client = getSupabaseClient();
  if (!client) {
    setState({ status: 'unconfigured', user: null });
    return;
  }

  void restoreExistingSession();
}

export function getAccountSnapshot(): AccountStoreState {
  return state;
}

export function useAccountStore() {
  const [snap, setSnap] = useState<AccountStoreState>(() => state);

  useEffect(() => {
    ensureInitialized();
    const onUpdate = () => setSnap(state);
    listeners.add(onUpdate);
    onUpdate();
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const register = useCallback(
    async (
      username: string,
      displayName: string,
      password: string,
    ): Promise<ServiceResult<AccountUser>> => {
      const guestSnapshot = getProfileSnapshot();
      const res = await signUpWithUsername(
        username,
        displayName,
        password,
        guestSnapshot,
      );
      if (!res.ok) return res;

      hydrateCloudProfile(res.data.profile);
      syncDisplayNameToOnlineLobbies(res.data.user.displayName);
      setState({
        status: 'authenticated',
        user: res.data.user,
        syncStatus: 'synced',
        syncError: null,
        lastSyncedAt: Date.now(),
      });
      return { ok: true, data: res.data.user };
    },
    [],
  );

  const login = useCallback(
    async (
      username: string,
      password: string,
    ): Promise<ServiceResult<AccountUser>> => {
      const res = await signInWithUsername(username, password);
      if (!res.ok) return res;

      hydrateCloudProfile(res.data.profile);
      syncDisplayNameToOnlineLobbies(res.data.user.displayName);
      setState({
        status: 'authenticated',
        user: res.data.user,
        syncStatus: 'synced',
        syncError: null,
        lastSyncedAt: Date.now(),
      });
      return { ok: true, data: res.data.user };
    },
    [],
  );

  const logout = useCallback(async (): Promise<ServiceResult<void>> => {
    if (pendingSyncProfile) {
      await flushPendingSync();
    }
    const res = await signOutAccount();
    if (!res.ok) return res;

    pendingSyncProfile = null;
    if (syncTimer) {
      clearTimeout(syncTimer);
      syncTimer = null;
    }
    restoreGuestProfileAfterLogout();
    setState({
      status: isSupabaseConfigured() ? 'guest' : 'unconfigured',
      user: null,
      syncStatus: 'idle',
      syncError: null,
      lastSyncedAt: null,
    });
    return { ok: true, data: undefined };
  }, []);

  const updateDisplayName = useCallback(
    async (nextName: string): Promise<ServiceResult<string>> => {
      const activeUser = state.user;
      if (!activeUser) {
        return { ok: false, error: 'Bạn chưa đăng nhập.' };
      }
      const res = await updateAccountDisplayName(activeUser.id, nextName);
      if (!res.ok) return res;

      const updatedUser: AccountUser = {
        ...activeUser,
        displayName: res.data,
      };
      syncDisplayNameToOnlineLobbies(res.data);
      setState({
        user: updatedUser,
        syncStatus: 'synced',
        lastSyncedAt: Date.now(),
      });
      return res;
    },
    [],
  );

  const changePassword = useCallback(
    async (nextPassword: string): Promise<ServiceResult<void>> => {
      if (!state.user) {
        return { ok: false, error: 'Bạn chưa đăng nhập.' };
      }
      return updateAccountPassword(nextPassword);
    },
    [],
  );

  const syncNow = useCallback(async (): Promise<void> => {
    if (state.status !== 'authenticated' || !state.user) return;
    pendingSyncProfile = getProfileSnapshot();
    await flushPendingSync();
  }, []);

  return {
    ...snap,
    register,
    login,
    logout,
    updateDisplayName,
    changePassword,
    syncNow,
  };
}
