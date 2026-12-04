import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_AVATAR_FRAMES,
  AVATAR_FRAMES,
  getAvatarFrameMeta,
  isAvatarFrameId,
} from '../../blockblast/engine/avatarFrames.ts';
import {
  ACHIEVEMENTS,
  evaluateAchievements,
} from '../../store/achievements.ts';
import {
  DEFAULT_PROFILE,
  mergeGuestProfileIntoCloud,
  sanitizeProfileData,
} from '../../store/profileSchema.ts';
import {
  dbRowToLeaderboardEntry,
  dbRowToPlayerProfile,
  profileToDbRow,
  usernameToSyntheticEmail,
  validateDisplayName,
  validatePassword,
  validateUsername,
} from '../accountTypes.ts';

describe('account validation & synthetic email mapping', () => {
  it('validates usernames, display names, and passwords strictly', () => {
    assert.deepEqual(validateUsername('  Corgi_99 '), { ok: true, value: 'corgi_99' });
    assert.equal(validateUsername('ab').ok, false);
    assert.equal(validateUsername('corgi-pro').ok, false);
    assert.equal(validateUsername('mèo_xám').ok, false);

    assert.deepEqual(validateDisplayName('  Corgi   Siêu Cấp '), {
      ok: true,
      value: 'Corgi Siêu Cấp',
    });
    assert.equal(validateDisplayName('A').ok, false);

    assert.equal(validatePassword('12345').ok, false);
    assert.deepEqual(validatePassword('secret123'), {
      ok: true,
      value: 'secret123',
    });

    assert.equal(usernameToSyntheticEmail('Corgi_99'), 'corgi_99@paws.local');
  });
});

describe('expanded 9 avatar frames & 17 cross-game achievements', () => {
  it('keeps 4 Block Blast milestone frames while exposing 9 total frames', () => {
    assert.equal(AVATAR_FRAMES.length, 4);
    assert.equal(ALL_AVATAR_FRAMES.length, 9);
    assert.equal(ACHIEVEMENTS.length, 17);
    assert.equal(isAvatarFrameId('frame_paws_legend'), true);
    assert.equal(getAvatarFrameMeta('frame_coop_harmony')?.source, 'achievement');
  });

  it('evaluates achievements, computes points, and auto-unlocks reward frames + paws_legend', () => {
    const richProfile = sanitizeProfileData({
      cookies: 1500,
      gamesPlayed: 30,
      gamesWon: 12,
      blockBlastBestScore: 25000,
      blockBlastBestStage: 10,
      survivalBestScore: 35000,
      survivalWins: 2,
      coopLevelRecords: {
        'glass_carry:cabin_bridge:1': { bestStars: 3, bestTimeSec: 60 },
        'glass_carry:cabin_bridge:2': { bestStars: 3, bestTimeSec: 70 },
        'glass_carry:cabin_bridge:3': { bestStars: 3, bestTimeSec: 80 },
        'glass_carry:cabin_bridge:4': { bestStars: 3, bestTimeSec: 90 },
        'glass_carry:cabin_bridge:5': { bestStars: 3, bestTimeSec: 100 },
      },
      unlockedAccessories: [
        'mu_jersey',
        'crown',
        'sunglasses',
        'scarf',
        'beanie',
        'angel_wings',
      ],
    });

    assert.ok(richProfile.achievementPoints >= 500);
    assert.ok(richProfile.achievements.paws_legend);
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_stage_5'));
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_stage_10'));
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_survivor_veteran'));
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_coop_harmony'));
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_champion_10'));
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_cookie_tycoon'));
    assert.ok(richProfile.unlockedAvatarFrames.includes('frame_paws_legend'));
  });

  it('preserves prior unlock timestamps on re-evaluation', () => {
    const firstIso = '2026-12-01T00:00:00.000Z';
    const res = evaluateAchievements(
      { ...DEFAULT_PROFILE, gamesPlayed: 1 },
      { first_match: firstIso },
      '2026-12-04T00:00:00.000Z',
    );
    assert.equal(res.achievements.first_match, firstIso);
    assert.deepEqual(res.newlyUnlockedIds, []);
  });
});

describe('cloud profile mapping, guest merge & leaderboard row sanitization', () => {
  it('merges guest progress cleanly into cloud profile on sign-up', () => {
    const guest = sanitizeProfileData({
      cookies: 450,
      gamesPlayed: 8,
      gamesWon: 5,
      blockBlastBestScore: 12000,
      blockBlastBestStage: 5,
      survivalBestScore: 16000,
      survivalWins: 1,
      equippedAvatarFrame: 'frame_stage_5',
      selectedAnimal: 'cat',
    });
    const merged = mergeGuestProfileIntoCloud(guest, DEFAULT_PROFILE);

    assert.equal(merged.cookies, 450);
    assert.equal(merged.blockBlastBestScore, 12000);
    assert.equal(merged.survivalWins, 1);
    assert.equal(merged.selectedAnimal, 'cat');
    assert.equal(merged.equippedAvatarFrame, 'frame_stage_5');
    assert.ok(merged.unlockedAvatarFrames.includes('frame_survivor_veteran'));
  });

  it('round-trips PlayerProfile <-> UserProfileDbRow and sanitizes leaderboard rows', () => {
    const source = sanitizeProfileData({
      cookies: 880,
      gamesPlayed: 14,
      gamesWon: 10,
      blockBlastBestScore: 18500,
      blockBlastBestStage: 6,
      survivalBestScore: 22000,
      survivalBestTimeSec: 390,
      survivalWins: 2,
      equippedAvatarFrame: 'frame_champion_10',
      selectedAnimal: 'shark',
    });

    const dbRow = profileToDbRow('u-123', 'Shark_King', 'Cá Mập Pro', source);
    assert.equal(dbRow.username, 'shark_king');
    assert.equal(dbRow.display_name, 'Cá Mập Pro');
    assert.equal(dbRow.achievement_points, source.achievementPoints);

    const restored = dbRowToPlayerProfile(dbRow);
    assert.equal(restored.cookies, 880);
    assert.equal(restored.equippedAvatarFrame, 'frame_champion_10');
    assert.equal(restored.selectedAnimal, 'shark');
    assert.equal(restored.achievementPoints, source.achievementPoints);

    const lbEntry = dbRowToLeaderboardEntry({
      ...dbRow,
      rank: '2',
      selected_animal: 'invalid_animal',
      equipped_avatar_frame: 'hacked_frame',
    });
    assert.equal(lbEntry.rank, 2);
    assert.equal(lbEntry.selectedAnimal, 'dog');
    assert.equal(lbEntry.equippedAvatarFrame, null);
    assert.equal(lbEntry.displayName, 'Cá Mập Pro');
  });
});
