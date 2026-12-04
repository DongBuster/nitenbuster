import { useCallback, useEffect, useState } from 'react';
import type { AnimalId } from '../engine/types.ts';
import { setAudioPreferences } from '../audio/soundEngine.ts';
import { CANDY_BOMB_COST } from '../blockblast/engine/types.ts';
import type { AvatarFrameId } from '../blockblast/engine/avatarFrames.ts';
import type { MatchReceipt } from '../blockblast/engine/verify.ts';
import {
  SHOP_ITEMS,
  toggleSlotAccessory,
  type ShopItem,
} from '../scene3d/accessoryCatalog.ts';
import type {
  CoopLevelNumber,
  CoopMapId,
  CoopMapRecord,
} from '../coop/maps/registry.ts';
import type { SurvivalMapId } from '../survival/sim/types.ts';
import { unwrapSignedProfile, wrapSignedProfile } from './profileIntegrity.ts';
import type { AchievementId } from './achievements.ts';
import {
  DEFAULT_PROFILE,
  applyBlockBlastStageProgress,
  mergeGuestProfileIntoCloud,
  sanitizeProfileData,
  settleBlockBlastMatch,
  settleCoopMatch,
  settleEventMatch,
  settleGlassCarryMatch,
  settleSurvivalMatch,
  type BlockBlastSettlementResult,
  type CoopSettlementResult,
  type EventSettlementResult,
  type GlassSettlementResult,
  type PlayerProfile,
  type ProfileSettings,
  type SurvivalSettlementResult,
} from './profileSchema.ts';

export {
  SHOP_ITEMS,
  applyBlockBlastStageProgress,
  mergeGuestProfileIntoCloud,
  settleBlockBlastMatch,
  settleCoopMatch,
  settleEventMatch,
  settleGlassCarryMatch,
  settleSurvivalMatch,
  type BlockBlastSettlementResult,
  type CoopMapRecord,
  type CoopSettlementResult,
  type EventSettlementResult,
  type GlassSettlementResult,
  type PlayerProfile,
  type ProfileSettings,
  type ShopItem,
  type SurvivalSettlementResult,
};

export interface ProfileUnlockEvent {
  id: string;
  kind: 'achievement' | 'frame';
  achievementId?: AchievementId;
  frameId?: AvatarFrameId;
}

const STORAGE_KEY = 'paws_3d_profile_v1';
const GUEST_BACKUP_KEY = 'paws_3d_guest_backup_v1';
const MAX_AUTHORIZED_BOMB_ENTRIES = 50;

let integrityTampered = false;
const authorizedBombsByMatchId = new Map<string, number>();
let unlockQueue: ProfileUnlockEvent[] = [];
let unlockSeq = 0;

function writeSignedProfileToKey(key: string, profile: PlayerProfile): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(key, wrapSignedProfile(profile));
  } catch {
    // Ignore quota / storage errors
  }
}

function writeSignedProfile(profile: PlayerProfile): void {
  writeSignedProfileToKey(STORAGE_KEY, profile);
}

function readSignedProfileFromKey(key: string): PlayerProfile | null {
  if (typeof window === 'undefined' || !window.localStorage) return null;
  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(key);
  } catch {
    return null;
  }
  const unwrapped = unwrapSignedProfile(raw);
  if (
    (unwrapped.status === 'valid_v2' || unwrapped.status === 'legacy_v1') &&
    unwrapped.data
  ) {
    return sanitizeProfileData(unwrapped.data);
  }
  return null;
}

function loadProfile(): PlayerProfile {
  if (typeof window === 'undefined' || !window.localStorage) {
    return DEFAULT_PROFILE;
  }

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return DEFAULT_PROFILE;
  }

  const unwrapped = unwrapSignedProfile(raw);
  if (unwrapped.status === 'empty') {
    return DEFAULT_PROFILE;
  }
  if (unwrapped.status === 'legacy_v1' && unwrapped.data) {
    const migrated = sanitizeProfileData(unwrapped.data);
    writeSignedProfile(migrated);
    return migrated;
  }
  if (unwrapped.status === 'valid_v2' && unwrapped.data) {
    return sanitizeProfileData(unwrapped.data);
  }

  integrityTampered = true;
  writeSignedProfile(DEFAULT_PROFILE);
  return DEFAULT_PROFILE;
}

let currentProfile: PlayerProfile = loadProfile();
const listeners = new Set<() => void>();
const mutationListeners = new Set<(profile: PlayerProfile) => void>();

function notifyListeners(): void {
  listeners.forEach((fn) => fn());
}

function enqueueUnlocks(prev: PlayerProfile, next: PlayerProfile): void {
  const newEvents: ProfileUnlockEvent[] = [];
  for (const achId of Object.keys(next.achievements)) {
    if (!prev.achievements[achId]) {
      unlockSeq += 1;
      newEvents.push({
        id: `ach_${unlockSeq}_${achId}`,
        kind: 'achievement',
        achievementId: achId as AchievementId,
      });
    }
  }
  const prevFrames = new Set(prev.unlockedAvatarFrames);
  for (const frameId of next.unlockedAvatarFrames) {
    if (!prevFrames.has(frameId)) {
      unlockSeq += 1;
      newEvents.push({
        id: `frame_${unlockSeq}_${frameId}`,
        kind: 'frame',
        frameId,
      });
    }
  }
  if (newEvents.length > 0) {
    unlockQueue = [...unlockQueue, ...newEvents].slice(-12);
  }
}

function persistAndNotify(
  next: PlayerProfile,
  options?: { silentSync?: boolean; suppressUnlocks?: boolean },
): void {
  const prev = currentProfile;
  const sanitized = sanitizeProfileData(
    next as unknown as Record<string, unknown>,
  );
  if (!options?.suppressUnlocks) {
    enqueueUnlocks(prev, sanitized);
  }
  currentProfile = sanitized;
  setAudioPreferences({
    sfxEnabled: sanitized.settings.sfxEnabled,
    bgmEnabled: sanitized.settings.bgmEnabled,
  });
  writeSignedProfile(sanitized);
  notifyListeners();
  if (!options?.silentSync) {
    mutationListeners.forEach((fn) => fn(sanitized));
  }
}

export function getProfileSnapshot(): PlayerProfile {
  return currentProfile;
}

export function subscribeProfileMutations(
  fn: (profile: PlayerProfile) => void,
): () => void {
  mutationListeners.add(fn);
  return () => {
    mutationListeners.delete(fn);
  };
}

export function backupGuestProfileIfNeeded(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!window.localStorage.getItem(GUEST_BACKUP_KEY)) {
      writeSignedProfileToKey(GUEST_BACKUP_KEY, currentProfile);
    }
  } catch {
    // Ignore storage errors
  }
}

export function hydrateCloudProfile(cloudProfile: PlayerProfile): void {
  backupGuestProfileIfNeeded();
  persistAndNotify(cloudProfile, { silentSync: true, suppressUnlocks: true });
}

export function restoreGuestProfileAfterLogout(): void {
  const backup = readSignedProfileFromKey(GUEST_BACKUP_KEY);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(GUEST_BACKUP_KEY);
    } catch {
      // Ignore storage errors
    }
  }
  persistAndNotify(backup ?? DEFAULT_PROFILE, {
    silentSync: true,
    suppressUnlocks: true,
  });
}

export function shiftProfileUnlockEvent(): ProfileUnlockEvent | null {
  if (unlockQueue.length === 0) return null;
  const [first, ...rest] = unlockQueue;
  unlockQueue = rest;
  notifyListeners();
  return first;
}

export function useProfileStore() {
  const [profile, setProfile] = useState<PlayerProfile>(() => currentProfile);
  const [integrityWarning, setIntegrityWarning] = useState<boolean>(
    () => integrityTampered,
  );
  const [pendingUnlock, setPendingUnlock] = useState<ProfileUnlockEvent | null>(
    () => unlockQueue[0] ?? null,
  );

  useEffect(() => {
    setAudioPreferences({
      sfxEnabled: currentProfile.settings.sfxEnabled,
      bgmEnabled: currentProfile.settings.bgmEnabled,
    });
    const onUpdate = () => {
      setProfile(currentProfile);
      setIntegrityWarning(integrityTampered);
      setPendingUnlock(unlockQueue[0] ?? null);
    };
    listeners.add(onUpdate);
    onUpdate();
    return () => {
      listeners.delete(onUpdate);
    };
  }, []);

  const dismissPendingUnlock = useCallback(() => {
    shiftProfileUnlockEvent();
  }, []);

  const dismissIntegrityWarning = useCallback(() => {
    if (!integrityTampered) return;
    integrityTampered = false;
    notifyListeners();
  }, []);

  const selectAnimal = useCallback((animal: AnimalId) => {
    persistAndNotify({
      ...currentProfile,
      selectedAnimal: animal,
    });
  }, []);

  const updateSettings = useCallback((patch: Partial<ProfileSettings>) => {
    persistAndNotify({
      ...currentProfile,
      settings: {
        ...currentProfile.settings,
        ...patch,
      },
    });
  }, []);

  const recordMatchResult = useCallback((won: boolean): number => {
    const reward = won ? 50 : 15;
    persistAndNotify({
      ...currentProfile,
      cookies: currentProfile.cookies + reward,
      gamesPlayed: currentProfile.gamesPlayed + 1,
      gamesWon: currentProfile.gamesWon + (won ? 1 : 0),
    });
    return reward;
  }, []);

  const recordBrawlResult = useCallback((rank: number): number => {
    const reward = rank === 1 ? 40 : rank === 2 ? 25 : rank === 3 ? 15 : 5;
    persistAndNotify({
      ...currentProfile,
      cookies: currentProfile.cookies + reward,
      gamesPlayed: currentProfile.gamesPlayed + 1,
      gamesWon: currentProfile.gamesWon + (rank === 1 ? 1 : 0),
    });
    return reward;
  }, []);

  const spendBlockBlastBomb = useCallback((matchId: string): boolean => {
    if (
      typeof matchId !== 'string' ||
      matchId.trim().length < 4 ||
      matchId.length > 80
    ) {
      return false;
    }
    if (currentProfile.settledMatchIds.includes(matchId)) {
      return false;
    }
    if ((authorizedBombsByMatchId.get(matchId) ?? 0) > 0) {
      return false;
    }
    if (currentProfile.cookies < CANDY_BOMB_COST) {
      return false;
    }

    persistAndNotify({
      ...currentProfile,
      cookies: currentProfile.cookies - CANDY_BOMB_COST,
    });

    if (authorizedBombsByMatchId.size >= MAX_AUTHORIZED_BOMB_ENTRIES) {
      const oldest = authorizedBombsByMatchId.keys().next().value;
      if (oldest !== undefined) {
        authorizedBombsByMatchId.delete(oldest);
      }
    }
    authorizedBombsByMatchId.set(matchId, 1);
    return true;
  }, []);

  const recordBlockBlastResult = useCallback(
    (
      receipt: MatchReceipt,
    ): {
      ok: boolean;
      reward: number;
      isNewBest: boolean;
      verifiedScore: number;
      newlyUnlockedFrames: AvatarFrameId[];
    } => {
      const matchId =
        receipt && typeof receipt === 'object' && typeof receipt.matchId === 'string'
          ? receipt.matchId
          : '';
      const authorizedBombs = matchId
        ? (authorizedBombsByMatchId.get(matchId) ?? 0)
        : 0;
      const settlement = settleBlockBlastMatch(
        currentProfile,
        receipt,
        authorizedBombs,
      );
      if (settlement.ok) {
        persistAndNotify(settlement.nextProfile);
        authorizedBombsByMatchId.delete(matchId);
      }
      return {
        ok: settlement.ok,
        reward: settlement.reward,
        isNewBest: settlement.isNewBest,
        verifiedScore: settlement.verifiedScore,
        newlyUnlockedFrames: settlement.newlyUnlockedFrames,
      };
    },
    [],
  );

  const unlockAvatarFramesForStage = useCallback(
    (stageReached: number): AvatarFrameId[] => {
      const progress = applyBlockBlastStageProgress(currentProfile, stageReached);
      if (progress.nextProfile !== currentProfile) {
        persistAndNotify(progress.nextProfile);
      }
      return progress.newlyUnlockedFrames;
    },
    [],
  );

  const equipAvatarFrame = useCallback((frameId: AvatarFrameId | null) => {
    if (
      frameId !== null &&
      !currentProfile.unlockedAvatarFrames.includes(frameId)
    ) {
      return;
    }
    if (currentProfile.equippedAvatarFrame === frameId) return;
    persistAndNotify({
      ...currentProfile,
      equippedAvatarFrame: frameId,
    });
  }, []);

  const recordGlassMatchResult = useCallback(
    (payload: { matchId: string; elapsedSec: number; shatters: number }) => {
      const settlement = settleGlassCarryMatch(currentProfile, payload);
      if (settlement.ok) {
        persistAndNotify(settlement.nextProfile);
      }
      return {
        ok: settlement.ok,
        reward: settlement.reward,
        stars: settlement.stars,
        isNewBest: settlement.isNewBest,
      };
    },
    [],
  );

  const recordCoopMatchResult = useCallback(
    (payload: {
      matchId: string;
      mapId: CoopMapId;
      mapPackId?: string;
      level?: CoopLevelNumber;
      elapsedSec: number;
      failures: number;
    }) => {
      const settlement = settleCoopMatch(currentProfile, payload);
      if (settlement.ok) {
        persistAndNotify(settlement.nextProfile);
      }
      return {
        ok: settlement.ok,
        mapId: settlement.mapId,
        mapPackId: settlement.mapPackId,
        level: settlement.level,
        stageKey: settlement.stageKey,
        reward: settlement.reward,
        stars: settlement.stars,
        isNewBest: settlement.isNewBest,
        unlockedNextLevel: settlement.unlockedNextLevel,
      };
    },
    [],
  );

  const recordEventResult = useCallback(
    (payload: { matchId: string; rank: number; totalPlayers: number }) => {
      const settlement = settleEventMatch(currentProfile, payload);
      if (settlement.ok) {
        persistAndNotify(settlement.nextProfile);
      }
      return {
        ok: settlement.ok,
        reward: settlement.reward,
      };
    },
    [],
  );

  const recordSurvivalResult = useCallback(
    (payload: {
      matchId: string;
      mapId: SurvivalMapId;
      victory: boolean;
      score: number;
      elapsedSec: number;
      endlessContinuation?: boolean;
    }) => {
      const settlement = settleSurvivalMatch(currentProfile, payload);
      if (settlement.ok) {
        persistAndNotify(settlement.nextProfile);
      }
      return {
        ok: settlement.ok,
        reward: settlement.reward,
        isNewBestScore: settlement.isNewBestScore,
        isNewBestTime: settlement.isNewBestTime,
      };
    },
    [],
  );

  const buyAccessory = useCallback((id: string): boolean => {
    const item = SHOP_ITEMS.find((i) => i.id === id);
    if (!item) return false;
    if (currentProfile.unlockedAccessories.includes(id)) return false;
    if (currentProfile.cookies < item.price) return false;

    persistAndNotify({
      ...currentProfile,
      cookies: currentProfile.cookies - item.price,
      unlockedAccessories: [...currentProfile.unlockedAccessories, id],
    });
    return true;
  }, []);

  const equipAccessory = useCallback((animal: AnimalId, id: string | null) => {
    if (id !== null && !currentProfile.unlockedAccessories.includes(id)) {
      return;
    }
    const nextLoadout =
      id === null
        ? []
        : toggleSlotAccessory(currentProfile.equippedAccessory[animal], id);

    persistAndNotify({
      ...currentProfile,
      equippedAccessory: {
        ...currentProfile.equippedAccessory,
        [animal]: nextLoadout,
      },
    });
  }, []);

  const clearAccessories = useCallback((animal: AnimalId) => {
    persistAndNotify({
      ...currentProfile,
      equippedAccessory: {
        ...currentProfile.equippedAccessory,
        [animal]: [],
      },
    });
  }, []);

  return {
    ...profile,
    profile,
    integrityWarning,
    dismissIntegrityWarning,
    pendingUnlock,
    dismissPendingUnlock,
    selectAnimal,
    updateSettings,
    recordMatchResult,
    recordBrawlResult,
    spendBlockBlastBomb,
    recordBlockBlastResult,
    unlockAvatarFramesForStage,
    equipAvatarFrame,
    recordGlassMatchResult,
    recordCoopMatchResult,
    recordEventResult,
    recordSurvivalResult,
    buyAccessory,
    equipAccessory,
    clearAccessories,
  };
}
