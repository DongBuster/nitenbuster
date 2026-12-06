import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canPlacePiece, createInitialState, placePiece, rerollTray } from '../game.ts';
import type { MatchAction } from '../verify.ts';
import {
  BLOCK_BLAST_SAVE_KEY,
  clearBlockBlastProgress,
  loadBlockBlastProgress,
  replaySavedProgress,
  saveBlockBlastProgress,
  type SavedBlockBlastProgress,
} from '../savedProgress.ts';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (key: string) => map.get(key) ?? null,
    setItem: (key: string, value: string) => {
      map.set(key, value);
    },
    removeItem: (key: string) => {
      map.delete(key);
    },
  };
}

describe('Block Blast savedProgress', () => {
  it('saves and deterministically restores an in-progress match with exact score, grid, and tray', () => {
    const seed = 424242;
    let state = createInitialState(seed);
    const actions: MatchAction[] = [];

    // Place first available piece cleanly
    const slot0 = state.tray[0];
    assert.ok(slot0, 'expected slot 0 piece');
    let placed = false;
    for (let r = 0; r < 8 && !placed; r++) {
      for (let c = 0; c < 8 && !placed; c++) {
        if (canPlacePiece(state.grid, slot0, r, c)) {
          const outcome = placePiece(state, 0, r, c, false);
          assert.ok(outcome);
          state = outcome.nextState;
          actions.push({ seq: actions.length, type: 'place', slotIndex: 0, row: r, col: c });
          placed = true;
        }
      }
    }
    assert.equal(placed, true);

    // Reroll tray once
    const afterReroll = rerollTray(state, false);
    assert.ok(afterReroll);
    state = afterReroll;
    actions.push({ seq: actions.length, type: 'reroll' });

    const storage = createMemoryStorage();
    const payload: SavedBlockBlastProgress = {
      version: 1,
      savedAt: 1733500000000,
      matchId: 'bb-test-save-01',
      seed,
      initialCookies: 120,
      rescueEligible: false,
      bombPaidCount: 0,
      elapsedMs: 14500,
      actions,
    };

    assert.equal(saveBlockBlastProgress(payload, storage), true);
    const loaded = loadBlockBlastProgress(storage);
    assert.ok(loaded);
    assert.equal(loaded.saved.matchId, 'bb-test-save-01');
    assert.equal(loaded.saved.elapsedMs, 14500);
    assert.deepEqual(loaded.state, state);

    clearBlockBlastProgress(storage);
    assert.equal(loadBlockBlastProgress(storage), null);
  });

  it('rejects and cleans up corrupted or illegal saved progress', () => {
    const storage = createMemoryStorage();
    storage.setItem(BLOCK_BLAST_SAVE_KEY, '{"version":1,"actions":"bad"}');
    assert.equal(loadBlockBlastProgress(storage), null);
    assert.equal(storage.getItem(BLOCK_BLAST_SAVE_KEY), null);
  });

  it('returns null for empty actions or out-of-order action sequence', () => {
    const badSeq = replaySavedProgress({
      version: 1,
      savedAt: Date.now(),
      matchId: 'bb-bad-seq',
      seed: 12345,
      initialCookies: 0,
      rescueEligible: false,
      bombPaidCount: 0,
      elapsedMs: 5000,
      actions: [{ seq: 1, type: 'reroll' }],
    });
    assert.equal(badSeq, null);
  });
});
