import {
  createInitialState,
  declineRescue,
  detonateCandyBombAt,
  placePiece,
  rerollTray,
} from './game.ts';
import type { BlastGameState } from './types.ts';
import { MAX_MATCH_ACTIONS, type MatchAction } from './verify.ts';

export const BLOCK_BLAST_SAVE_KEY = 'paws_blockblast_saved_match_v1';

export interface SavedBlockBlastProgress {
  version: 1;
  savedAt: number;
  matchId: string;
  seed: number;
  initialCookies: number;
  rescueEligible: boolean;
  bombPaidCount: number;
  elapsedMs: number;
  actions: MatchAction[];
}

export interface LoadedBlockBlastProgress {
  saved: SavedBlockBlastProgress;
  state: BlastGameState;
}

interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function resolveStorage(storage?: StorageLike): StorageLike | null {
  if (storage) return storage;
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

/**
 * Replays a saved Block Blast action ledger deterministically from its seed.
 * Returns null if the payload is malformed, contains illegal moves, or has already finished.
 */
export function replaySavedProgress(
  saved: unknown,
): BlastGameState | null {
  if (!saved || typeof saved !== 'object') return null;
  const candidate = saved as Partial<SavedBlockBlastProgress>;

  if (candidate.version !== 1) return null;
  if (
    typeof candidate.matchId !== 'string' ||
    candidate.matchId.trim().length < 4 ||
    candidate.matchId.length > 80
  ) {
    return null;
  }
  if (typeof candidate.seed !== 'number' || !Number.isFinite(candidate.seed)) {
    return null;
  }
  if (
    typeof candidate.savedAt !== 'number' ||
    !Number.isFinite(candidate.savedAt)
  ) {
    return null;
  }
  if (
    typeof candidate.initialCookies !== 'number' ||
    !Number.isFinite(candidate.initialCookies) ||
    candidate.initialCookies < 0
  ) {
    return null;
  }
  if (typeof candidate.rescueEligible !== 'boolean') return null;
  if (
    typeof candidate.bombPaidCount !== 'number' ||
    !Number.isSafeInteger(candidate.bombPaidCount) ||
    candidate.bombPaidCount < 0 ||
    candidate.bombPaidCount > 1
  ) {
    return null;
  }
  if (
    typeof candidate.elapsedMs !== 'number' ||
    !Number.isFinite(candidate.elapsedMs) ||
    candidate.elapsedMs < 0
  ) {
    return null;
  }
  if (
    !Array.isArray(candidate.actions) ||
    candidate.actions.length === 0 ||
    candidate.actions.length > MAX_MATCH_ACTIONS
  ) {
    return null;
  }

  let state = createInitialState(candidate.seed);
  let bombActions = 0;
  let rerollActions = 0;
  const canOfferRescue = candidate.rescueEligible;

  for (let i = 0; i < candidate.actions.length; i++) {
    const action = candidate.actions[i];
    if (!action || typeof action !== 'object' || action.seq !== i) {
      return null;
    }

    if (action.type === 'place') {
      if (
        !Number.isSafeInteger(action.slotIndex) ||
        !Number.isSafeInteger(action.row) ||
        !Number.isSafeInteger(action.col)
      ) {
        return null;
      }
      const outcome = placePiece(
        state,
        action.slotIndex,
        action.row,
        action.col,
        canOfferRescue,
      );
      if (!outcome) return null;
      state = outcome.nextState;
    } else if (action.type === 'bomb') {
      bombActions++;
      if (
        bombActions > 1 ||
        bombActions > candidate.bombPaidCount ||
        !Number.isSafeInteger(action.row) ||
        !Number.isSafeInteger(action.col)
      ) {
        return null;
      }
      const outcome = detonateCandyBombAt(state, action.row, action.col);
      if (!outcome) return null;
      state = outcome.nextState;
    } else if (action.type === 'reroll') {
      rerollActions++;
      if (rerollActions > 1) return null;
      const next = rerollTray(state, canOfferRescue);
      if (!next) return null;
      state = next;
    } else if (action.type === 'declineRescue') {
      if (state.phase !== 'rescuePrompt') return null;
      state = declineRescue(state);
    } else {
      return null;
    }
  }

  if (bombActions !== candidate.bombPaidCount) return null;
  if (state.phase === 'gameOver') return null;

  return state;
}

export function saveBlockBlastProgress(
  payload: SavedBlockBlastProgress,
  storage?: StorageLike,
): boolean {
  const store = resolveStorage(storage);
  if (!store) return false;
  try {
    store.setItem(BLOCK_BLAST_SAVE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function clearBlockBlastProgress(storage?: StorageLike): void {
  const store = resolveStorage(storage);
  if (!store) return;
  try {
    store.removeItem(BLOCK_BLAST_SAVE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}

export function loadBlockBlastProgress(
  storage?: StorageLike,
): LoadedBlockBlastProgress | null {
  const store = resolveStorage(storage);
  if (!store) return null;
  try {
    const raw = store.getItem(BLOCK_BLAST_SAVE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    const state = replaySavedProgress(parsed);
    if (!state) {
      store.removeItem(BLOCK_BLAST_SAVE_KEY);
      return null;
    }
    return {
      saved: parsed as SavedBlockBlastProgress,
      state,
    };
  } catch {
    clearBlockBlastProgress(store);
    return null;
  }
}
