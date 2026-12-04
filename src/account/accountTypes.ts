import type { AnimalId } from '../engine/types.ts';
import {
  isAvatarFrameId,
  sanitizeAvatarFrameList,
  type AvatarFrameId,
} from '../blockblast/engine/avatarFrames.ts';
import { countTotalCoopLevelStars } from '../coop/maps/registry.ts';
import { sanitizeAchievementsRecord } from '../store/achievements.ts';
import {
  VALID_ANIMALS,
  sanitizeProfileData,
  type PlayerProfile,
} from '../store/profileSchema.ts';

export type AccountAuthStatus =
  | 'unconfigured'
  | 'loading'
  | 'guest'
  | 'authenticated';

export type AccountSyncStatus = 'idle' | 'syncing' | 'synced' | 'error';

export interface AccountUser {
  id: string;
  username: string;
  displayName: string;
  createdAt?: string;
}

export type LeaderboardCategory =
  | 'achievements'
  | 'cookies'
  | 'blockblast'
  | 'survival'
  | 'coop'
  | 'wins';

export interface LeaderboardCategoryMeta {
  readonly id: LeaderboardCategory;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
  readonly accentClass: string;
}

export const LEADERBOARD_CATEGORIES: readonly LeaderboardCategoryMeta[] = [
  {
    id: 'achievements',
    label: 'Điểm Thành Tích',
    shortLabel: 'Thành Tích',
    description: 'Tổng điểm từ 17 thành tích đa game toàn hệ thống PAWS.',
    accentClass: 'text-amber-300',
  },
  {
    id: 'cookies',
    label: 'Đại Gia Cookies',
    shortLabel: 'Cookies',
    description: 'Tổng số Cookies tích lũy qua các chế độ chơi.',
    accentClass: 'text-yellow-300',
  },
  {
    id: 'blockblast',
    label: 'Block Blast 8×8',
    shortLabel: 'Block Blast',
    description: 'Kỷ lục điểm cao nhất & Stage đạt được trong Block Blast PAWS.',
    accentClass: 'text-emerald-300',
  },
  {
    id: 'survival',
    label: 'Survival 2D',
    shortLabel: 'Survival',
    description: 'Điểm sinh tồn cao nhất & số chiến dịch chiến thắng.',
    accentClass: 'text-fuchsia-300',
  },
  {
    id: 'coop',
    label: 'Duo Co-op 3D',
    shortLabel: 'Duo Co-op ★',
    description: 'Tổng số sao ★ chinh phục qua các màn hợp tác 2 người.',
    accentClass: 'text-cyan-300',
  },
  {
    id: 'wins',
    label: 'Số Trận Thắng',
    shortLabel: 'Trận Thắng',
    description: 'Tổng số ván thắng trên Cards, Brawl, Event Cup & các chế độ.',
    accentClass: 'text-sky-300',
  },
] as const;

export interface LeaderboardEntry {
  rank: number;
  id: string;
  username: string;
  displayName: string;
  selectedAnimal: AnimalId;
  equippedAvatarFrame: AvatarFrameId | null;
  unlockedAvatarFrames: AvatarFrameId[];
  equippedAccessory: Partial<Record<AnimalId, string[]>>;
  cookies: number;
  gamesPlayed: number;
  gamesWon: number;
  blockBlastBestScore: number;
  blockBlastBestStage: number;
  survivalBestScore: number;
  survivalBestTimeSec: number;
  survivalWins: number;
  coopTotalStars: number;
  glassBestStars: number;
  glassBestTimeSec: number | null;
  achievementPoints: number;
  achievements: Record<string, string>;
  updatedAt: string;
}

export interface UserRankSummary extends LeaderboardEntry {
  totalUsers: number;
}

export interface UserProfileDbRow {
  id: string;
  username: string;
  display_name: string;
  selected_animal: string;
  equipped_avatar_frame: string | null;
  unlocked_avatar_frames: string[];
  equipped_accessory: Record<string, unknown>;
  unlocked_accessories: string[];
  cookies: number;
  games_played: number;
  games_won: number;
  block_blast_best_score: number;
  block_blast_best_stage: number;
  survival_best_score: number;
  survival_best_time_sec: number;
  survival_wins: number;
  coop_total_stars: number;
  coop_records: Record<string, unknown>;
  coop_level_records: Record<string, unknown>;
  glass_best_stars: number;
  glass_best_time_sec: number | null;
  achievements: Record<string, unknown>;
  achievement_points: number;
  settled_match_ids: string[];
  settings: Record<string, unknown>;
  created_at?: string;
  updated_at?: string;
}

const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function validateUsername(
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const value = normalizeUsername(raw);
  if (value.length < 3 || value.length > 20) {
    return {
      ok: false,
      error: 'Tên đăng nhập phải từ 3 đến 20 ký tự.',
    };
  }
  if (!USERNAME_RE.test(value)) {
    return {
      ok: false,
      error: 'Tên đăng nhập chỉ dùng chữ thường không dấu (a-z), số (0-9) và dấu "_".',
    };
  }
  return { ok: true, value };
}

export function validateDisplayName(
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  const value = raw.trim().replace(/\s+/g, ' ');
  if (value.length < 2 || value.length > 24) {
    return {
      ok: false,
      error: 'Tên hiển thị phải từ 2 đến 24 ký tự.',
    };
  }
  return { ok: true, value };
}

export function validatePassword(
  raw: string,
): { ok: true; value: string } | { ok: false; error: string } {
  if (raw.length < 6 || raw.length > 72) {
    return {
      ok: false,
      error: 'Mật khẩu phải từ 6 đến 72 ký tự.',
    };
  }
  return { ok: true, value: raw };
}

/** Maps a validated username to an internal synthetic email for Supabase Auth. */
export function usernameToSyntheticEmail(username: string): string {
  return `${normalizeUsername(username)}@paws.local`;
}

export function profileToDbRow(
  userId: string,
  username: string,
  displayName: string,
  profile: PlayerProfile,
): Omit<UserProfileDbRow, 'created_at' | 'updated_at'> {
  const clean = sanitizeProfileData(
    profile as unknown as Record<string, unknown>,
  );
  return {
    id: userId,
    username: normalizeUsername(username),
    display_name: displayName.trim().slice(0, 24) || normalizeUsername(username),
    selected_animal: clean.selectedAnimal,
    equipped_avatar_frame: clean.equippedAvatarFrame,
    unlocked_avatar_frames: [...clean.unlockedAvatarFrames],
    equipped_accessory: { ...clean.equippedAccessory },
    unlocked_accessories: [...clean.unlockedAccessories],
    cookies: clean.cookies,
    games_played: clean.gamesPlayed,
    games_won: clean.gamesWon,
    block_blast_best_score: clean.blockBlastBestScore,
    block_blast_best_stage: clean.blockBlastBestStage,
    survival_best_score: clean.survivalBestScore,
    survival_best_time_sec: clean.survivalBestTimeSec,
    survival_wins: clean.survivalWins,
    coop_total_stars: countTotalCoopLevelStars(clean.coopLevelRecords),
    coop_records: { ...clean.coopRecords },
    coop_level_records: { ...clean.coopLevelRecords },
    glass_best_stars: clean.glassBestStars,
    glass_best_time_sec: clean.glassBestTimeSec,
    achievements: { ...clean.achievements },
    achievement_points: clean.achievementPoints,
    settled_match_ids: [...clean.settledMatchIds],
    settings: { ...clean.settings },
  };
}

export function dbRowToPlayerProfile(row: Partial<UserProfileDbRow>): PlayerProfile {
  return sanitizeProfileData({
    cookies: row.cookies,
    gamesPlayed: row.games_played,
    gamesWon: row.games_won,
    blockBlastBestScore: row.block_blast_best_score,
    blockBlastBestStage: row.block_blast_best_stage,
    unlockedAvatarFrames: row.unlocked_avatar_frames,
    equippedAvatarFrame: row.equipped_avatar_frame,
    glassBestTimeSec: row.glass_best_time_sec,
    glassBestStars: row.glass_best_stars,
    coopRecords: row.coop_records,
    coopLevelRecords: row.coop_level_records,
    survivalBestScore: row.survival_best_score,
    survivalBestTimeSec: row.survival_best_time_sec,
    survivalWins: row.survival_wins,
    achievements: row.achievements,
    settledMatchIds: row.settled_match_ids,
    selectedAnimal: row.selected_animal,
    unlockedAccessories: row.unlocked_accessories,
    equippedAccessory: row.equipped_accessory,
    settings: row.settings,
  });
}

function toSafeInt(val: unknown, fallback = 0): number {
  const num = typeof val === 'string' ? Number(val) : val;
  return typeof num === 'number' && Number.isFinite(num)
    ? Math.max(0, Math.floor(num))
    : fallback;
}

export function dbRowToLeaderboardEntry(
  raw: Record<string, unknown>,
): LeaderboardEntry {
  const animalRaw = typeof raw.selected_animal === 'string' ? raw.selected_animal : 'dog';
  const selectedAnimal: AnimalId = VALID_ANIMALS.includes(animalRaw as AnimalId)
    ? (animalRaw as AnimalId)
    : 'dog';
  const unlockedAvatarFrames = sanitizeAvatarFrameList(raw.unlocked_avatar_frames);
  const equippedFrameRaw = raw.equipped_avatar_frame;
  const equippedAvatarFrame: AvatarFrameId | null = isAvatarFrameId(equippedFrameRaw)
    ? equippedFrameRaw
    : null;

  const equippedAccessory: Partial<Record<AnimalId, string[]>> = {};
  if (
    raw.equipped_accessory &&
    typeof raw.equipped_accessory === 'object' &&
    !Array.isArray(raw.equipped_accessory)
  ) {
    const accMap = raw.equipped_accessory as Record<string, unknown>;
    for (const a of VALID_ANIMALS) {
      const list = accMap[a];
      if (Array.isArray(list)) {
        equippedAccessory[a] = list.filter((x): x is string => typeof x === 'string');
      }
    }
  }

  return {
    rank: Math.max(1, toSafeInt(raw.rank, 1)),
    id: typeof raw.id === 'string' ? raw.id : '',
    username: typeof raw.username === 'string' ? raw.username : 'player',
    displayName:
      typeof raw.display_name === 'string' && raw.display_name.trim().length > 0
        ? raw.display_name.trim()
        : typeof raw.username === 'string'
          ? raw.username
          : 'Người chơi',
    selectedAnimal,
    equippedAvatarFrame,
    unlockedAvatarFrames,
    equippedAccessory,
    cookies: toSafeInt(raw.cookies, 0),
    gamesPlayed: toSafeInt(raw.games_played, 0),
    gamesWon: toSafeInt(raw.games_won, 0),
    blockBlastBestScore: toSafeInt(raw.block_blast_best_score, 0),
    blockBlastBestStage: Math.max(1, toSafeInt(raw.block_blast_best_stage, 1)),
    survivalBestScore: toSafeInt(raw.survival_best_score, 0),
    survivalBestTimeSec: toSafeInt(raw.survival_best_time_sec, 0),
    survivalWins: toSafeInt(raw.survival_wins, 0),
    coopTotalStars: toSafeInt(raw.coop_total_stars, 0),
    glassBestStars: Math.min(3, toSafeInt(raw.glass_best_stars, 0)),
    glassBestTimeSec:
      typeof raw.glass_best_time_sec === 'number' &&
      Number.isFinite(raw.glass_best_time_sec) &&
      raw.glass_best_time_sec > 0
        ? raw.glass_best_time_sec
        : null,
    achievementPoints: toSafeInt(raw.achievement_points, 0),
    achievements: sanitizeAchievementsRecord(raw.achievements),
    updatedAt: typeof raw.updated_at === 'string' ? raw.updated_at : '',
  };
}
