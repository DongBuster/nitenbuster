import {
  countTotalCoopLevelStars,
  type CoopMapRecord,
} from '../coop/maps/registry.ts';
import type { AvatarFrameId } from '../blockblast/engine/avatarFrames.ts';

export type AchievementId =
  | 'first_match'
  | 'veteran_25'
  | 'win_3'
  | 'win_10'
  | 'bb_score_5k'
  | 'bb_score_20k'
  | 'bb_stage_5'
  | 'bb_stage_10'
  | 'bb_stage_20'
  | 'surv_win_1'
  | 'surv_score_30k'
  | 'coop_stars_5'
  | 'coop_stars_15'
  | 'coop_stars_40'
  | 'fashion_6'
  | 'cookie_1000'
  | 'paws_legend';

export type AchievementCategory =
  | 'general'
  | 'blockblast'
  | 'survival'
  | 'coop'
  | 'collection';

export type AchievementRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface AchievementProfileView {
  cookies: number;
  gamesPlayed: number;
  gamesWon: number;
  blockBlastBestScore: number;
  blockBlastBestStage: number;
  survivalBestScore: number;
  survivalBestTimeSec: number;
  survivalWins: number;
  coopLevelRecords: Record<string, CoopMapRecord>;
  unlockedAccessories: string[];
  unlockedAvatarFrames: AvatarFrameId[];
}

export interface AchievementProgress {
  current: number;
  target: number;
  unlocked: boolean;
}

export interface AchievementSpec {
  readonly id: AchievementId;
  readonly title: string;
  readonly description: string;
  readonly category: AchievementCategory;
  readonly rarity: AchievementRarity;
  readonly points: number;
  readonly rewardFrameId?: AvatarFrameId;
  readonly getProgress: (
    profile: AchievementProfileView,
    basePoints?: number,
  ) => AchievementProgress;
}

export const ACHIEVEMENT_CATEGORY_LABELS: Record<AchievementCategory, string> = {
  general: 'Đa Game',
  blockblast: 'Block Blast',
  survival: 'Survival 2D',
  coop: 'Duo Co-op 3D',
  collection: 'Bộ Sưu Tập',
};

export const ACHIEVEMENT_RARITY_STYLES: Record<
  AchievementRarity,
  { readonly label: string; readonly badgeClass: string }
> = {
  common: {
    label: 'Phổ Thông',
    badgeClass: 'border-slate-400/40 bg-slate-800/80 text-slate-200',
  },
  rare: {
    label: 'Hiếm',
    badgeClass: 'border-sky-400/50 bg-sky-950/85 text-sky-200',
  },
  epic: {
    label: 'Sử Thi',
    badgeClass: 'border-fuchsia-400/55 bg-fuchsia-950/85 text-fuchsia-200',
  },
  legendary: {
    label: 'Huyền Thoại',
    badgeClass: 'border-amber-300/70 bg-amber-950/90 text-amber-200',
  },
};

export const ACHIEVEMENTS: readonly AchievementSpec[] = [
  {
    id: 'first_match',
    title: 'Bước Chân Đầu Tiên',
    description: 'Hoàn thành ván đấu đầu tiên ở bất kỳ chế độ nào.',
    category: 'general',
    rarity: 'common',
    points: 20,
    getProgress: (p) => ({
      current: Math.min(1, p.gamesPlayed),
      target: 1,
      unlocked: p.gamesPlayed >= 1,
    }),
  },
  {
    id: 'win_3',
    title: 'Khởi Động Chiến Thắng',
    description: 'Giành tổng cộng 3 trận thắng trên toàn hệ thống PAWS.',
    category: 'general',
    rarity: 'common',
    points: 30,
    getProgress: (p) => ({
      current: Math.min(3, p.gamesWon),
      target: 3,
      unlocked: p.gamesWon >= 3,
    }),
  },
  {
    id: 'veteran_25',
    title: 'Tay Chơi Kỳ Cựu',
    description: 'Tham gia đủ 25 ván đấu ở các chế độ PAWS Arcade.',
    category: 'general',
    rarity: 'rare',
    points: 50,
    getProgress: (p) => ({
      current: Math.min(25, p.gamesPlayed),
      target: 25,
      unlocked: p.gamesPlayed >= 25,
    }),
  },
  {
    id: 'win_10',
    title: 'Nhà Vô Địch PAWS',
    description: 'Đạt 10 trận thắng tổng hợp để mở khóa Khung Cúp Vô Địch.',
    category: 'general',
    rarity: 'epic',
    points: 75,
    rewardFrameId: 'frame_champion_10',
    getProgress: (p) => ({
      current: Math.min(10, p.gamesWon),
      target: 10,
      unlocked: p.gamesWon >= 10,
    }),
  },
  {
    id: 'bb_score_5k',
    title: 'Thợ Xếp Khối Lành Nghề',
    description: 'Đạt kỷ lục từ 5.000 điểm trở lên trong Block Blast PAWS.',
    category: 'blockblast',
    rarity: 'common',
    points: 30,
    getProgress: (p) => ({
      current: Math.min(5_000, p.blockBlastBestScore),
      target: 5_000,
      unlocked: p.blockBlastBestScore >= 5_000,
    }),
  },
  {
    id: 'bb_score_20k',
    title: 'Bậc Thầy Lưới 8×8',
    description: 'Đạt kỷ lục từ 20.000 điểm trở lên trong Block Blast PAWS.',
    category: 'blockblast',
    rarity: 'rare',
    points: 60,
    getProgress: (p) => ({
      current: Math.min(20_000, p.blockBlastBestScore),
      target: 20_000,
      unlocked: p.blockBlastBestScore >= 20_000,
    }),
  },
  {
    id: 'bb_stage_5',
    title: 'Chinh Phục Tinh Tú',
    description: 'Đạt Stage 5 trong Block Blast PAWS (mở Khung Tinh Tú).',
    category: 'blockblast',
    rarity: 'rare',
    points: 50,
    rewardFrameId: 'frame_stage_5',
    getProgress: (p) => ({
      current: Math.min(5, p.blockBlastBestStage),
      target: 5,
      unlocked: p.blockBlastBestStage >= 5,
    }),
  },
  {
    id: 'bb_stage_10',
    title: 'Sức Mạnh Thái Cực',
    description: 'Đạt Stage 10 trong Block Blast PAWS (mở Khung Thái Cực Prism).',
    category: 'blockblast',
    rarity: 'epic',
    points: 80,
    rewardFrameId: 'frame_stage_10',
    getProgress: (p) => ({
      current: Math.min(10, p.blockBlastBestStage),
      target: 10,
      unlocked: p.blockBlastBestStage >= 10,
    }),
  },
  {
    id: 'bb_stage_20',
    title: 'Chí Tôn Ngân Hà',
    description: 'Đạt Stage 20 trong Block Blast PAWS (mở Khung Chí Tôn Ngân Hà).',
    category: 'blockblast',
    rarity: 'legendary',
    points: 120,
    rewardFrameId: 'frame_stage_20',
    getProgress: (p) => ({
      current: Math.min(20, p.blockBlastBestStage),
      target: 20,
      unlocked: p.blockBlastBestStage >= 20,
    }),
  },
  {
    id: 'surv_win_1',
    title: 'Kẻ Sống Sót Kiên Cường',
    description:
      'Thắng 1 chiến dịch Survival 2D hoặc đạt 15.000 điểm (mở Khung Rồng Tuyết Sinh Tồn).',
    category: 'survival',
    rarity: 'rare',
    points: 60,
    rewardFrameId: 'frame_survivor_veteran',
    getProgress: (p) => {
      const unlocked = p.survivalWins >= 1 || p.survivalBestScore >= 15_000;
      return {
        current: unlocked ? 1 : Math.min(14_999, p.survivalBestScore),
        target: unlocked ? 1 : 15_000,
        unlocked,
      };
    },
  },
  {
    id: 'surv_score_30k',
    title: 'Chiến Thần Vô Cực',
    description: 'Đạt kỷ lục từ 30.000 điểm trở lên trong PAWS Survival 2D.',
    category: 'survival',
    rarity: 'epic',
    points: 90,
    getProgress: (p) => ({
      current: Math.min(30_000, p.survivalBestScore),
      target: 30_000,
      unlocked: p.survivalBestScore >= 30_000,
    }),
  },
  {
    id: 'coop_stars_5',
    title: 'Đồng Đội Ăn Ý',
    description: 'Thu thập tổng cộng 5★ trong PAWS Duo Co-op 3D.',
    category: 'coop',
    rarity: 'common',
    points: 30,
    getProgress: (p) => {
      const stars = countTotalCoopLevelStars(p.coopLevelRecords);
      return { current: Math.min(5, stars), target: 5, unlocked: stars >= 5 };
    },
  },
  {
    id: 'coop_stars_15',
    title: 'Pha Lê Đồng Tâm',
    description:
      'Thu thập tổng cộng 15★ trong PAWS Duo Co-op 3D (mở Khung Pha Lê Đồng Tâm).',
    category: 'coop',
    rarity: 'rare',
    points: 60,
    rewardFrameId: 'frame_coop_harmony',
    getProgress: (p) => {
      const stars = countTotalCoopLevelStars(p.coopLevelRecords);
      return {
        current: Math.min(15, stars),
        target: 15,
        unlocked: stars >= 15,
      };
    },
  },
  {
    id: 'coop_stars_40',
    title: 'Bậc Thầy Hợp Tác',
    description: 'Thu thập tổng cộng 40★ qua các màn PAWS Duo Co-op 3D.',
    category: 'coop',
    rarity: 'legendary',
    points: 100,
    getProgress: (p) => {
      const stars = countTotalCoopLevelStars(p.coopLevelRecords);
      return {
        current: Math.min(40, stars),
        target: 40,
        unlocked: stars >= 40,
      };
    },
  },
  {
    id: 'fashion_6',
    title: 'Tín Đồ Thời Trang 3D',
    description: 'Sở hữu ít nhất 6 phụ kiện phối đồ trong tủ đồ PAWS.',
    category: 'collection',
    rarity: 'rare',
    points: 50,
    getProgress: (p) => ({
      current: Math.min(6, p.unlockedAccessories.length),
      target: 6,
      unlocked: p.unlockedAccessories.length >= 6,
    }),
  },
  {
    id: 'cookie_1000',
    title: 'Đại Gia Bánh Quy',
    description:
      'Tích lũy từ 1.000 Cookies hoặc sở hữu 6 phụ kiện (mở Khung Hoàng Gia Bánh Quy).',
    category: 'collection',
    rarity: 'epic',
    points: 75,
    rewardFrameId: 'frame_cookie_tycoon',
    getProgress: (p) => {
      const unlocked = p.cookies >= 1_000 || p.unlockedAccessories.length >= 6;
      return {
        current: unlocked ? 1_000 : Math.min(999, p.cookies),
        target: 1_000,
        unlocked,
      };
    },
  },
  {
    id: 'paws_legend',
    title: 'Huyền Thoại PAWS',
    description:
      'Đạt 500 Điểm Thành Tích toàn hệ thống (mở Khung Huyền Thoại PAWS).',
    category: 'general',
    rarity: 'legendary',
    points: 120,
    rewardFrameId: 'frame_paws_legend',
    getProgress: (_p, basePoints = 0) => ({
      current: Math.min(500, basePoints),
      target: 500,
      unlocked: basePoints >= 500,
    }),
  },
];

const ACHIEVEMENT_MAP = new Map<AchievementId, AchievementSpec>(
  ACHIEVEMENTS.map((a) => [a.id, a]),
);

export function isAchievementId(value: unknown): value is AchievementId {
  return typeof value === 'string' && ACHIEVEMENT_MAP.has(value as AchievementId);
}

export function getAchievementSpec(id: AchievementId): AchievementSpec | null {
  return ACHIEVEMENT_MAP.get(id) ?? null;
}

export function sanitizeAchievementsRecord(raw: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return out;
  }
  const obj = raw as Record<string, unknown>;
  for (const spec of ACHIEVEMENTS) {
    const val = obj[spec.id];
    if (typeof val === 'string' && val.trim().length > 0 && val.length <= 40) {
      out[spec.id] = val.trim();
    }
  }
  return out;
}

export interface AchievementEvaluationResult {
  achievements: Record<string, string>;
  achievementPoints: number;
  newlyUnlockedIds: AchievementId[];
  rewardFrameIds: AvatarFrameId[];
}

/**
 * Evaluates all 17 achievements against current profile stats, preserves prior
 * unlock timestamps, computes total achievementPoints, and collects reward frames.
 */
export function evaluateAchievements(
  profile: AchievementProfileView,
  existing: Record<string, string> = {},
  nowIso: string = new Date().toISOString(),
): AchievementEvaluationResult {
  const next: Record<string, string> = { ...existing };
  const newlyUnlockedIds: AchievementId[] = [];
  const rewardFrames = new Set<AvatarFrameId>();
  let basePoints = 0;

  // Pass 1: Evaluate all non-meta achievements first
  for (const spec of ACHIEVEMENTS) {
    if (spec.id === 'paws_legend') continue;
    const prog = spec.getProgress(profile);
    if (prog.unlocked || Boolean(next[spec.id])) {
      if (!next[spec.id]) {
        next[spec.id] = nowIso;
        newlyUnlockedIds.push(spec.id);
      }
      basePoints += spec.points;
      if (spec.rewardFrameId) {
        rewardFrames.add(spec.rewardFrameId);
      }
    }
  }

  // Pass 2: Evaluate meta-achievement (paws_legend) using basePoints
  const legendSpec = ACHIEVEMENT_MAP.get('paws_legend');
  let totalPoints = basePoints;
  if (legendSpec) {
    const prog = legendSpec.getProgress(profile, basePoints);
    if (prog.unlocked || Boolean(next[legendSpec.id])) {
      if (!next[legendSpec.id]) {
        next[legendSpec.id] = nowIso;
        newlyUnlockedIds.push(legendSpec.id);
      }
      totalPoints += legendSpec.points;
      if (legendSpec.rewardFrameId) {
        rewardFrames.add(legendSpec.rewardFrameId);
      }
    }
  }

  return {
    achievements: next,
    achievementPoints: totalPoints,
    newlyUnlockedIds,
    rewardFrameIds: Array.from(rewardFrames),
  };
}
