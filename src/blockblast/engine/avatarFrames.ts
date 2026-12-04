import type { StageThemeId } from './stages.ts';

export type BlockBlastAvatarFrameId =
  | 'frame_stage_5'
  | 'frame_stage_10'
  | 'frame_stage_15'
  | 'frame_stage_20';

export type AchievementAvatarFrameId =
  | 'frame_survivor_veteran'
  | 'frame_coop_harmony'
  | 'frame_champion_10'
  | 'frame_cookie_tycoon'
  | 'frame_paws_legend';

export type AvatarFrameId = BlockBlastAvatarFrameId | AchievementAvatarFrameId;

export type AvatarFrameSource = 'blockblast' | 'achievement';

export interface AvatarFrameMeta {
  readonly id: AvatarFrameId;
  readonly name: string;
  readonly description: string;
  readonly source: AvatarFrameSource;
  readonly unlockLabel: string;
  readonly requiredStage?: 5 | 10 | 15 | 20;
  readonly stageThemeId?: StageThemeId;
  readonly rarityLabel: string;
  readonly primaryHex: string;
  readonly secondaryHex: string;
  readonly glowRgba: string;
  readonly badgeClass: string;
}

export const AVATAR_FRAME_MILESTONE_STAGES = [5, 10, 15, 20] as const;

/** Block Blast Stage-milestone frames (Stage 5, 10, 15, 20). */
export const AVATAR_FRAMES: readonly AvatarFrameMeta[] = [
  {
    id: 'frame_stage_5',
    name: 'Khung Tinh Tú',
    description: 'Vòng sao chàm lam tỏa sáng 4 góc — phần thưởng đạt Stage 5.',
    source: 'blockblast',
    unlockLabel: 'Block Blast Stage 5',
    requiredStage: 5,
    stageThemeId: 'celestial',
    rarityLabel: 'Hiếm',
    primaryHex: '#67E8F9',
    secondaryHex: '#A78BFA',
    glowRgba: 'rgba(103, 232, 249, 0.55)',
    badgeClass: 'border-cyan-300/60 bg-indigo-950/90 text-cyan-100',
  },
  {
    id: 'frame_stage_10',
    name: 'Khung Thái Cực Prism',
    description: 'Vòng lăng kính đa sắc đính đỉnh kim cương — phần thưởng đạt Stage 10.',
    source: 'blockblast',
    unlockLabel: 'Block Blast Stage 10',
    requiredStage: 10,
    stageThemeId: 'prism_eternal',
    rarityLabel: 'Sử Thi',
    primaryHex: '#FDE047',
    secondaryHex: '#E879F9',
    glowRgba: 'rgba(232, 121, 249, 0.6)',
    badgeClass: 'border-fuchsia-300/70 bg-fuchsia-950/90 text-yellow-100',
  },
  {
    id: 'frame_stage_15',
    name: 'Khung Phượng Hoàng Lửa',
    description: 'Vòng lửa mặt trời kèm đôi cánh phượng hoàng rực cháy — phần thưởng đạt Stage 15.',
    source: 'blockblast',
    unlockLabel: 'Block Blast Stage 15',
    requiredStage: 15,
    stageThemeId: 'solar_phoenix',
    rarityLabel: 'Huyền Thoại',
    primaryHex: '#FB923C',
    secondaryHex: '#FACC15',
    glowRgba: 'rgba(251, 146, 60, 0.68)',
    badgeClass: 'border-orange-300/75 bg-orange-950/90 text-amber-100',
  },
  {
    id: 'frame_stage_20',
    name: 'Khung Chí Tôn Ngân Hà',
    description: 'Vương miện thiên hà tối thượng cùng hào quang đôi — phần thưởng đạt Stage 20.',
    source: 'blockblast',
    unlockLabel: 'Block Blast Stage 20',
    requiredStage: 20,
    stageThemeId: 'astral_sovereign',
    rarityLabel: 'Thần Thoại',
    primaryHex: '#FEF08A',
    secondaryHex: '#34D399',
    glowRgba: 'rgba(250, 204, 21, 0.78)',
    badgeClass: 'border-yellow-200/85 bg-emerald-950/95 text-yellow-100',
  },
];

/** Cross-game achievement frames earned across Survival, Duo Co-op, Wins, Cookies & Total Points. */
export const ACHIEVEMENT_AVATAR_FRAMES: readonly AvatarFrameMeta[] = [
  {
    id: 'frame_survivor_veteran',
    name: 'Khung Rồng Tuyết Sinh Tồn',
    description: 'Vòng năng lượng băng tím kết tinh từ chiến trường PAWS Survival 2D.',
    source: 'achievement',
    unlockLabel: 'Thắng 1 chiến dịch Survival hoặc ≥ 15.000đ',
    rarityLabel: 'Hiếm',
    primaryHex: '#E879F9',
    secondaryHex: '#38BDF8',
    glowRgba: 'rgba(217, 70, 239, 0.62)',
    badgeClass: 'border-fuchsia-300/65 bg-fuchsia-950/90 text-fuchsia-100',
  },
  {
    id: 'frame_coop_harmony',
    name: 'Khung Pha Lê Đồng Tâm',
    description: 'Đôi vòng pha lê đan xen tượng trưng cho sự ăn ý hoàn hảo của cặp đôi PAWS.',
    source: 'achievement',
    unlockLabel: 'Đạt tổng ≥ 15★ trong Duo Co-op 3D',
    rarityLabel: 'Hiếm',
    primaryHex: '#22D3EE',
    secondaryHex: '#FDE047',
    glowRgba: 'rgba(34, 211, 238, 0.62)',
    badgeClass: 'border-cyan-300/65 bg-cyan-950/90 text-cyan-100',
  },
  {
    id: 'frame_champion_10',
    name: 'Khung Cúp Vô Địch',
    description: 'Vòng nguyệt quế vàng kim vinh danh chiến binh thắng từ 10 ván đấu trở lên.',
    source: 'achievement',
    unlockLabel: 'Đạt ≥ 10 trận thắng tổng hợp',
    rarityLabel: 'Sử Thi',
    primaryHex: '#FACC15',
    secondaryHex: '#F59E0B',
    glowRgba: 'rgba(250, 204, 21, 0.68)',
    badgeClass: 'border-amber-300/75 bg-amber-950/90 text-amber-100',
  },
  {
    id: 'frame_cookie_tycoon',
    name: 'Khung Hoàng Gia Bánh Quy',
    description: 'Viền vàng hoàng gia nạm hồng ngọc dành cho đại gia sở hữu nhiều Cookies & phụ kiện.',
    source: 'achievement',
    unlockLabel: 'Đạt ≥ 1.000 Cookies hoặc ≥ 6 phụ kiện',
    rarityLabel: 'Huyền Thoại',
    primaryHex: '#FBBF24',
    secondaryHex: '#FB7185',
    glowRgba: 'rgba(251, 113, 133, 0.65)',
    badgeClass: 'border-rose-300/75 bg-rose-950/90 text-rose-100',
  },
  {
    id: 'frame_paws_legend',
    name: 'Khung Huyền Thoại PAWS',
    description: 'Hào quang đa sắc tối thượng dành cho cao thủ đạt 500 Điểm Thành Tích toàn hệ thống.',
    source: 'achievement',
    unlockLabel: 'Đạt ≥ 500 Điểm Thành Tích',
    rarityLabel: 'Thần Thoại',
    primaryHex: '#FEF08A',
    secondaryHex: '#C084FC',
    glowRgba: 'rgba(192, 132, 252, 0.78)',
    badgeClass: 'border-yellow-200/85 bg-purple-950/95 text-yellow-100',
  },
];

/** Complete catalog of all 9 Avatar Frames across Block Blast & Cross-Game Achievements. */
export const ALL_AVATAR_FRAMES: readonly AvatarFrameMeta[] = [
  ...AVATAR_FRAMES,
  ...ACHIEVEMENT_AVATAR_FRAMES,
];

const AVATAR_FRAME_MAP = new Map<AvatarFrameId, AvatarFrameMeta>(
  ALL_AVATAR_FRAMES.map((frame) => [frame.id, frame]),
);

export function isAvatarFrameId(value: unknown): value is AvatarFrameId {
  return typeof value === 'string' && AVATAR_FRAME_MAP.has(value as AvatarFrameId);
}

export function getAvatarFrameMeta(
  frameId: AvatarFrameId | null | undefined,
): AvatarFrameMeta | null {
  if (!frameId) return null;
  return AVATAR_FRAME_MAP.get(frameId) ?? null;
}

/** Returns all Block Blast stage-milestone avatar frame IDs earned upon reaching a given stage. */
export function getUnlockedAvatarFramesForStage(stage: number): AvatarFrameId[] {
  if (!Number.isFinite(stage) || stage < 5) return [];
  const safeStage = Math.floor(stage);
  return AVATAR_FRAMES.filter(
    (frame) => frame.requiredStage !== undefined && safeStage >= frame.requiredStage,
  ).map((frame) => frame.id);
}

/** Returns the next locked Block Blast stage-milestone frame, or null once all 4 are unlocked. */
export function getNextAvatarFrameMilestone(
  unlockedFrames: readonly AvatarFrameId[],
): AvatarFrameMeta | null {
  const unlockedSet = new Set(unlockedFrames);
  return AVATAR_FRAMES.find((frame) => !unlockedSet.has(frame.id)) ?? null;
}

export function sanitizeAvatarFrameList(raw: unknown): AvatarFrameId[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<AvatarFrameId>();
  const out: AvatarFrameId[] = [];
  for (const item of raw) {
    if (isAvatarFrameId(item) && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}
