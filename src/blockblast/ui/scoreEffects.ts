import type { StageThemeId } from '../engine/stages.ts';
import type { MoveOutcome } from '../engine/types.ts';

export type ScorePulseTier = 'normal' | 'multi' | 'combo' | 'bomb' | 'allClear';

export interface ScorePulseEvent {
  seq: number;
  points: number;
  tier: ScorePulseTier;
}

export interface StageScoreVisual {
  readonly cardClass: string;
  readonly labelClass: string;
  readonly digitGradient: string;
  readonly digitGlow: string;
  readonly beamGradient: string;
  readonly streakActiveClass: string;
  readonly sparkColors: readonly string[];
}

export interface ScoreSparkSpec {
  readonly id: number;
  readonly dx: number;
  readonly dy: number;
  readonly sizePx: number;
  readonly colorHex: string;
  readonly delayMs: number;
  readonly star: boolean;
}

/**
 * All stage scoreboard gradients strictly use 2-stop sRGB linear-gradients so
 * Stage Up never triggers cold Skia multi-stop/oklab shader compilations.
 */
const STAGE_SCORE_VISUALS: Record<StageThemeId, StageScoreVisual> = {
  timber: {
    cardClass:
      'border-[#9C6338]/75 bg-[linear-gradient(180deg,#341D11,#1A0D07)] shadow-[0_10px_24px_rgba(0,0,0,0.45)]',
    labelClass: 'text-amber-300/85',
    digitGradient: 'linear-gradient(180deg, #FFFBEB, #F59E0B)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(253,230,138,0.36), transparent)',
    streakActiveClass: 'border-amber-300/70 bg-amber-500/25 text-amber-100',
    sparkColors: ['#FEF3C7', '#FBBF24', '#FB923C'],
  },
  aurora: {
    cardClass:
      'border-sky-400/65 bg-[linear-gradient(180deg,#13334F,#081726)] shadow-[0_10px_24px_rgba(14,165,233,0.24)]',
    labelClass: 'text-sky-300/90',
    digitGradient: 'linear-gradient(180deg, #F0F9FF, #34D399)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(125,211,252,0.42), transparent)',
    streakActiveClass: 'border-sky-300/70 bg-sky-500/25 text-sky-100',
    sparkColors: ['#E0F2FE', '#38BDF8', '#34D399'],
  },
  sakura: {
    cardClass:
      'border-pink-400/70 bg-[linear-gradient(180deg,#3E183A,#1B0919)] shadow-[0_10px_24px_rgba(236,72,153,0.26)]',
    labelClass: 'text-pink-300/90',
    digitGradient: 'linear-gradient(180deg, #FFF1F2, #C084FC)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(251,207,232,0.44), transparent)',
    streakActiveClass: 'border-pink-300/75 bg-pink-500/25 text-pink-100',
    sparkColors: ['#FCE7F3', '#F472B6', '#C084FC'],
  },
  royal: {
    cardClass:
      'border-yellow-400/80 bg-[linear-gradient(180deg,#3B280D,#170F04)] shadow-[0_10px_24px_rgba(250,204,21,0.28)]',
    labelClass: 'text-yellow-300/95',
    digitGradient: 'linear-gradient(180deg, #FEFCE8, #FB7185)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(254,240,138,0.48), transparent)',
    streakActiveClass: 'border-yellow-300/80 bg-yellow-500/25 text-yellow-100',
    sparkColors: ['#FEF9C3', '#FACC15', '#FB7185'],
  },
  celestial: {
    cardClass:
      'border-violet-400/85 bg-[linear-gradient(180deg,#2A1B59,#0E0824)] shadow-[0_10px_26px_rgba(139,92,246,0.34)]',
    labelClass: 'text-cyan-200/95',
    digitGradient: 'linear-gradient(180deg, #ECFEFF, #C4B5FD)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(165,243,252,0.48), transparent)',
    streakActiveClass: 'border-cyan-300/80 bg-violet-500/30 text-cyan-50',
    sparkColors: ['#FEF3C7', '#67E8F9', '#C4B5FD'],
  },
  inferno: {
    cardClass:
      'border-orange-400/90 bg-[linear-gradient(180deg,#44170B,#170604)] shadow-[0_10px_26px_rgba(249,115,22,0.34)]',
    labelClass: 'text-orange-200/95',
    digitGradient: 'linear-gradient(180deg, #FFF7ED, #F43F5E)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(253,186,116,0.48), transparent)',
    streakActiveClass: 'border-orange-300/85 bg-orange-500/30 text-orange-50',
    sparkColors: ['#FEF08A', '#FB923C', '#FB7185'],
  },
  emerald_jade: {
    cardClass:
      'border-emerald-400/90 bg-[linear-gradient(180deg,#0F3C2E,#051611)] shadow-[0_10px_26px_rgba(16,185,129,0.34)]',
    labelClass: 'text-emerald-200/95',
    digitGradient: 'linear-gradient(180deg, #ECFDF5, #FCD34D)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(167,243,208,0.48), transparent)',
    streakActiveClass: 'border-emerald-300/85 bg-emerald-500/30 text-emerald-50',
    sparkColors: ['#D1FAE5', '#34D399', '#FCD34D'],
  },
  cyber_neon: {
    cardClass:
      'border-cyan-400/90 bg-[linear-gradient(180deg,#132245,#060B1C)] shadow-[0_10px_26px_rgba(6,182,212,0.36)]',
    labelClass: 'text-cyan-200',
    digitGradient: 'linear-gradient(180deg, #ECFEFF, #F472B6)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(34,211,238,0.5), transparent)',
    streakActiveClass: 'border-cyan-300/85 bg-cyan-500/30 text-cyan-50',
    sparkColors: ['#ECFEFF', '#22D3EE', '#F472B6'],
  },
  eclipse: {
    cardClass:
      'border-amber-400/90 bg-[linear-gradient(180deg,#251342,#0B0417)] shadow-[0_10px_26px_rgba(124,58,237,0.38)]',
    labelClass: 'text-amber-200',
    digitGradient: 'linear-gradient(180deg, #FFF7ED, #A78BFA)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(253,186,116,0.5), transparent)',
    streakActiveClass: 'border-amber-300/90 bg-violet-600/30 text-amber-50',
    sparkColors: ['#FFF7ED', '#FB923C', '#C4B5FD'],
  },
  prism_eternal: {
    cardClass:
      'border-fuchsia-300/95 bg-[linear-gradient(180deg,#301961,#0D0722)] shadow-[0_10px_28px_rgba(168,85,247,0.4)]',
    labelClass: 'text-yellow-200',
    digitGradient: 'linear-gradient(180deg, #FEF08A, #E879F9)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(254,240,138,0.52), transparent)',
    streakActiveClass: 'border-yellow-200/90 bg-fuchsia-500/30 text-white',
    sparkColors: ['#FEF08A', '#67E8F9', '#F0ABFC', '#FFFFFF'],
  },
  abyss_ocean: {
    cardClass:
      'border-sky-400/90 bg-[linear-gradient(180deg,#0A2F52,#03101F)] shadow-[0_10px_26px_rgba(2,132,199,0.36)]',
    labelClass: 'text-teal-200',
    digitGradient: 'linear-gradient(180deg, #F0FDFA, #38BDF8)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(94,234,212,0.5), transparent)',
    streakActiveClass: 'border-teal-300/85 bg-sky-500/30 text-teal-50',
    sparkColors: ['#CCFBF1', '#5EEAD4', '#38BDF8'],
  },
  golden_pharaoh: {
    cardClass:
      'border-amber-300/90 bg-[linear-gradient(180deg,#3E2B0F,#150E04)] shadow-[0_10px_26px_rgba(217,119,6,0.36)]',
    labelClass: 'text-amber-200',
    digitGradient: 'linear-gradient(180deg, #FFFBEB, #60A5FA)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(252,211,77,0.5), transparent)',
    streakActiveClass: 'border-amber-300/85 bg-amber-500/30 text-amber-50',
    sparkColors: ['#FEF3C7', '#FBBF24', '#60A5FA'],
  },
  crimson_samurai: {
    cardClass:
      'border-rose-400/90 bg-[linear-gradient(180deg,#45111C,#180509)] shadow-[0_10px_26px_rgba(220,38,38,0.38)]',
    labelClass: 'text-rose-200',
    digitGradient: 'linear-gradient(180deg, #FFF1F2, #FACC15)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(253,164,175,0.5), transparent)',
    streakActiveClass: 'border-rose-300/85 bg-rose-600/30 text-rose-50',
    sparkColors: ['#FFE4E6', '#FB7185', '#FACC15'],
  },
  frost_valkyrie: {
    cardClass:
      'border-sky-200/90 bg-[linear-gradient(180deg,#1E325E,#0B1226)] shadow-[0_10px_26px_rgba(125,211,252,0.36)]',
    labelClass: 'text-sky-100',
    digitGradient: 'linear-gradient(180deg, #FFFFFF, #A5B4FC)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(224,242,254,0.52), transparent)',
    streakActiveClass: 'border-sky-200/85 bg-sky-400/30 text-white',
    sparkColors: ['#FFFFFF', '#BAE6FD', '#A5B4FC'],
  },
  solar_phoenix: {
    cardClass:
      'border-orange-300/95 bg-[linear-gradient(180deg,#521F0B,#1B0803)] shadow-[0_10px_28px_rgba(249,115,22,0.4)]',
    labelClass: 'text-yellow-200',
    digitGradient: 'linear-gradient(180deg, #FEF08A, #EA580C)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(254,240,138,0.54), transparent)',
    streakActiveClass: 'border-yellow-200/90 bg-orange-500/35 text-yellow-50',
    sparkColors: ['#FFFFFF', '#FEF08A', '#FB923C', '#F97316'],
  },
  void_nebula: {
    cardClass:
      'border-purple-300/95 bg-[linear-gradient(180deg,#2E1354,#0D041C)] shadow-[0_10px_28px_rgba(147,51,234,0.4)]',
    labelClass: 'text-fuchsia-200',
    digitGradient: 'linear-gradient(180deg, #FAF5FF, #F472B6)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(232,121,249,0.52), transparent)',
    streakActiveClass: 'border-fuchsia-300/90 bg-purple-600/35 text-fuchsia-50',
    sparkColors: ['#FAF5FF', '#C084FC', '#F472B6', '#F0ABFC'],
  },
  jade_dragon: {
    cardClass:
      'border-emerald-300/95 bg-[linear-gradient(180deg,#0E4A3D,#041814)] shadow-[0_10px_28px_rgba(16,185,129,0.4)]',
    labelClass: 'text-emerald-200',
    digitGradient: 'linear-gradient(180deg, #ECFDF5, #22D3EE)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(110,231,183,0.52), transparent)',
    streakActiveClass: 'border-emerald-300/90 bg-emerald-500/35 text-emerald-50',
    sparkColors: ['#ECFDF5', '#34D399', '#22D3EE', '#A7F3D0'],
  },
  arcane_clockwork: {
    cardClass:
      'border-amber-300/95 bg-[linear-gradient(180deg,#3D2A14,#130C05)] shadow-[0_10px_28px_rgba(217,119,6,0.4)]',
    labelClass: 'text-amber-200',
    digitGradient: 'linear-gradient(180deg, #FCD34D, #C4B5FD)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(252,211,77,0.52), transparent)',
    streakActiveClass: 'border-amber-300/90 bg-amber-500/35 text-amber-50',
    sparkColors: ['#FEF3C7', '#F59E0B', '#C4B5FD', '#FFFFFF'],
  },
  supernova_core: {
    cardClass:
      'border-rose-300/95 bg-[linear-gradient(180deg,#3E1346,#120416)] shadow-[0_10px_28px_rgba(244,63,94,0.42)]',
    labelClass: 'text-cyan-100',
    digitGradient: 'linear-gradient(180deg, #FDA4AF, #38BDF8)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(251,113,133,0.54), transparent)',
    streakActiveClass: 'border-cyan-200/90 bg-rose-500/35 text-white',
    sparkColors: ['#FFFFFF', '#FB7185', '#38BDF8', '#FEF08A'],
  },
  astral_sovereign: {
    cardClass:
      'border-yellow-200 bg-[linear-gradient(180deg,#1E424C,#081318)] shadow-[0_10px_28px_rgba(250,204,21,0.44)]',
    labelClass: 'text-yellow-100',
    digitGradient: 'linear-gradient(180deg, #FEF08A, #6EE7B7)',
    digitGlow: 'none',
    beamGradient: 'linear-gradient(110deg, rgba(254,240,138,0.56), transparent)',
    streakActiveClass: 'border-yellow-200 bg-yellow-400/35 text-white',
    sparkColors: ['#FFFFFF', '#FEF08A', '#6EE7B7', '#D8B4FE'],
  },
};

/** Returns stage-matched visual tokens for the Block Blast scoreboard header. */
export function getStageScoreVisual(stageId: StageThemeId): StageScoreVisual {
  return STAGE_SCORE_VISUALS[stageId] ?? STAGE_SCORE_VISUALS.timber;
}

/** Builds deterministic radial starlight spark specs around the score digits on point gain. */
export function buildScoreSparks(
  tier: ScorePulseTier,
  points: number,
  stageId: StageThemeId,
  stageTier = 1,
): ScoreSparkSpec[] {
  const baseCount =
    tier === 'allClear'
      ? 12
      : tier === 'combo' || tier === 'bomb'
        ? 8
        : tier === 'multi'
          ? 6
          : points >= 40
            ? 4
            : 0;
  if (baseCount === 0) return [];
  const tierBonus =
    stageTier >= 15 ? 8 : stageTier >= 11 ? 6 : stageTier >= 8 ? 4 : stageTier >= 6 ? 2 : 0;
  const count = baseCount + tierBonus;

  const colors = getStageScoreVisual(stageId).sparkColors;
  const sparks: ScoreSparkSpec[] = [];
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
    const radiusX = 36 + (i % 3) * 14 + (tier === 'allClear' ? 14 : 0);
    const radiusY = 20 + (i % 2) * 10 + (tier === 'allClear' ? 8 : 0);
    sparks.push({
      id: i,
      dx: Math.round(Math.cos(angle) * radiusX),
      dy: Math.round(Math.sin(angle) * radiusY),
      sizePx: i % 2 === 0 ? 8 : 5,
      colorHex: colors[i % colors.length],
      delayMs: (i % 4) * 28,
      star: i % 2 === 0,
    });
  }
  return sparks;
}

/**
 * Determine visual celebration intensity for the scoreboard pulse from a move outcome.
 */
export function resolveScorePulseTier(
  outcome: Pick<
    MoveOutcome,
    'allClear' | 'stageUp' | 'clearedRows' | 'clearedCols' | 'streakAfter' | 'destroyedByBomb'
  >,
  source: 'place' | 'bomb',
): ScorePulseTier {
  if (outcome.allClear || outcome.stageUp) {
    return 'allClear';
  }
  if (source === 'bomb' || outcome.destroyedByBomb.length > 0) {
    return 'bomb';
  }
  const lineCount = outcome.clearedRows.length + outcome.clearedCols.length;
  if (lineCount > 0 && outcome.streakAfter >= 2) {
    return 'combo';
  }
  if (lineCount >= 2) {
    return 'multi';
  }
  return 'normal';
}

/**
 * Compute bounded roll animation duration scaled by points gained and move tier.
 */
export function computeRollDurationMs(
  delta: number,
  tier: ScorePulseTier,
): number {
  if (!Number.isFinite(delta) || delta <= 0) {
    return 0;
  }
  const tierBonus =
    tier === 'allClear'
      ? 80
      : tier === 'combo' || tier === 'bomb'
        ? 45
        : tier === 'multi'
          ? 25
          : 0;
  const raw = 240 + Math.min(220, Math.round(Math.sqrt(delta) * 11)) + tierBonus;
  return Math.min(580, raw);
}

/**
 * Ease-out cubic interpolation for the rolling scoreboard digit display.
 */
export function interpolateScoreCounter(
  fromScore: number,
  toScore: number,
  progress: number,
): number {
  if (!Number.isFinite(progress) || progress <= 0) {
    return Math.round(fromScore);
  }
  if (progress >= 1) {
    return Math.round(toScore);
  }
  const eased = 1 - Math.pow(1 - progress, 3);
  return Math.round(fromScore + (toScore - fromScore) * eased);
}

/**
 * Return true only once the player overtakes a non-zero prior personal best score.
 */
export function isBeatingBestScore(score: number, bestScore: number): boolean {
  return (
    Number.isFinite(score) &&
    Number.isFinite(bestScore) &&
    bestScore > 0 &&
    score > bestScore
  );
}
