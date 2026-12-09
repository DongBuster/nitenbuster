import { memo, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Crown, Flame, Sparkles, Trophy } from 'lucide-react';
import {
  getStageScoreMultiplier,
  type BoardStageTheme,
} from '../engine/stages.ts';
import {
  buildScoreSparks,
  computeRollDurationMs,
  getStageScoreVisual,
  interpolateScoreCounter,
  isBeatingBestScore,
  type ScorePulseEvent,
  type ScorePulseTier,
} from './scoreEffects.ts';

export interface ScoreHeaderCardProps {
  score: number;
  bestScore: number;
  streak: number;
  stageNumber: number;
  stageTheme: BoardStageTheme;
  pulse: ScorePulseEvent | null;
  reducedMotion: boolean;
}

type SparkStyleVars = CSSProperties & Record<'--bb-dx' | '--bb-dy', string>;

const STAR_CLIP_PATH =
  'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)';

const HALO_GLOW_TIERS = new Set<ScorePulseTier>([
  'multi',
  'combo',
  'bomb',
  'allClear',
]);

function readOsReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Stage-reactive scoreboard mounted above the 8x8 Block Blast board with
 * metallic/prism stage-colored digits, rolling ease-out counter, spring pop,
 * sweeping light beam, and radial starlight sparks on point gains.
 */
export const ScoreHeaderCard = memo(function ScoreHeaderCard({
  score,
  bestScore,
  streak,
  stageNumber,
  stageTheme,
  pulse,
  reducedMotion,
}: ScoreHeaderCardProps) {
  const [osReducedMotion, setOsReducedMotion] = useState<boolean>(
    readOsReducedMotion,
  );
  const [visiblePulse, setVisiblePulse] = useState<ScorePulseEvent | null>(
    null,
  );
  const [stageFlashSeq, setStageFlashSeq] = useState<number>(0);

  const displayedRef = useRef<number>(score);
  const digitsRef = useRef<HTMLSpanElement | null>(null);
  const lastSeqRef = useRef<number>(0);
  const prevStageRef = useRef<number>(stageNumber);
  const pulseRef = useRef<ScorePulseEvent | null>(pulse);
  pulseRef.current = pulse;

  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }
    const mql = window.matchMedia('(prefers-reduced-motion: reduce)');
    const handleChange = (event: MediaQueryListEvent) => {
      setOsReducedMotion(event.matches);
    };
    setOsReducedMotion(mql.matches);
    mql.addEventListener('change', handleChange);
    return () => {
      mql.removeEventListener('change', handleChange);
    };
  }, []);

  useEffect(() => {
    if (stageNumber > prevStageRef.current) {
      setStageFlashSeq((seq) => seq + 1);
    }
    prevStageRef.current = stageNumber;
  }, [stageNumber]);

  const effectiveReducedMotion = reducedMotion || osReducedMotion;

  useEffect(() => {
    const syncDigitsDom = (val: number) => {
      displayedRef.current = val;
      if (digitsRef.current) {
        digitsRef.current.textContent = val.toLocaleString('vi-VN');
      }
    };

    if (score === displayedRef.current) {
      syncDigitsDom(score);
      return;
    }

    if (score < displayedRef.current || effectiveReducedMotion) {
      syncDigitsDom(score);
      return;
    }

    const startValue = displayedRef.current;
    const activeTier = pulseRef.current?.tier ?? 'normal';
    const durationMs = computeRollDurationMs(score - startValue, activeTier);
    if (durationMs <= 0) {
      syncDigitsDom(score);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    // Update the digits text node directly inside rAF so rolling counters cause 0 React re-renders during Stage Up VFX.
    const step = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const nextValue = interpolateScoreCounter(startValue, score, progress);
      if (nextValue !== displayedRef.current) {
        syncDigitsDom(nextValue);
      }
      if (progress < 1) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [score, effectiveReducedMotion]);

  useEffect(() => {
    if (!pulse || pulse.points <= 0) {
      setVisiblePulse(null);
      return;
    }
    lastSeqRef.current = pulse.seq;
    setVisiblePulse(pulse);
    const timer = window.setTimeout(() => {
      setVisiblePulse(null);
    }, 920);
    return () => {
      window.clearTimeout(timer);
    };
  }, [pulse]);

  const stageVisual = getStageScoreVisual(stageTheme.id);
  const stageMultiplier = getStageScoreMultiplier(stageNumber);
  const motionFlagClass = reducedMotion ? ' bb-no-motion' : '';
  const beatingBest = isBeatingBestScore(score, bestScore);
  const showHalo =
    visiblePulse !== null && HALO_GLOW_TIERS.has(visiblePulse.tier);
  const showShimmer = streak >= 2 || stageTheme.tier >= 4 || beatingBest;

  const sparks = useMemo(
    () =>
      visiblePulse
        ? buildScoreSparks(
            visiblePulse.tier,
            visiblePulse.points,
            stageTheme.id,
            stageTheme.tier,
          )
        : [],
    [stageTheme.id, stageTheme.tier, visiblePulse],
  );

  const haloStyle: CSSProperties | undefined = showHalo
    ? {
        borderColor: stageTheme.accentHex,
        boxShadow: `inset 0 0 22px ${stageTheme.accentHex}66, 0 0 26px ${stageTheme.accentHex}66`,
      }
    : undefined;

  const digitStyle: CSSProperties = {
    backgroundImage: stageVisual.digitGradient,
    filter: stageVisual.digitGlow,
  };

  const deltaStyle: CSSProperties = {
    borderColor: `${stageTheme.sweepColorHex}DD`,
    backgroundColor: 'rgba(18, 11, 8, 0.92)',
    color: '#FFFFFF',
  };

  const beamKey =
    showHalo && visiblePulse
      ? `beam-pulse-${visiblePulse.seq}`
      : stageFlashSeq > 0
        ? `beam-stage-${stageFlashSeq}`
        : null;

  return (
    <section
      aria-label="Bảng điểm hiện tại trên bàn cờ"
      className={`relative w-full max-w-[492px] overflow-hidden rounded-2xl border-2 px-3 py-1.5 transition-colors duration-300 sm:rounded-3xl sm:px-4 sm:py-2 ${stageVisual.cardClass}`}
      style={{ contain: 'layout style paint' }}
    >
      {/* Tier 3+ VIP top edge shimmer highlight */}
      {stageTheme.vipTier >= 3 && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-4 top-0 h-[2px] rounded-full opacity-90"
          style={{
            background: `linear-gradient(90deg, transparent 0%, ${stageTheme.sweepColorHex} 50%, transparent 100%)`,
          }}
        />
      )}
      {/* Compositor glow ring when clearing lines, combos, or All Clear */}
      {showHalo && visiblePulse && (
        <span
          key={`halo-${visiblePulse.seq}`}
          aria-hidden="true"
          className={`bb-score-halo${motionFlagClass} pointer-events-none absolute inset-0 rounded-[inherit] border-2`}
          style={haloStyle}
        />
      )}

      {/* Diagonal light beam sweep on big clears or Stage Up */}
      {beamKey && (
        <span
          key={beamKey}
          aria-hidden="true"
          className={`bb-score-beam${motionFlagClass} pointer-events-none absolute inset-y-0 left-0 w-2/3`}
          style={{ background: stageVisual.beamGradient }}
        />
      )}

      <div className="relative z-10 flex flex-nowrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-nowrap items-center gap-1.5 overflow-hidden whitespace-nowrap sm:gap-2">
            <span
              className={`shrink-0 text-[10px] font-extrabold uppercase tracking-wider transition-colors duration-300 sm:text-[11px] ${stageVisual.labelClass}`}
            >
              Điểm Hiện Tại
            </span>
            {beatingBest ? (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-yellow-200/80 bg-gradient-to-r from-amber-400 to-orange-400 px-1.5 py-0.5 text-[9px] font-black uppercase leading-none tracking-wide text-[#24130a] shadow-sm sm:px-2 sm:text-[10px]">
                <Sparkles aria-hidden="true" className="h-2.5 w-2.5" />
                <span>New Best!</span>
              </span>
            ) : (
              bestScore > 0 && (
                <span className="inline-flex min-w-0 items-center gap-1 truncate text-[10px] font-bold text-white/75 sm:text-[11px]">
                  <Trophy
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0"
                    style={{ color: stageTheme.accentHex }}
                  />
                  <span className="truncate tabular-nums">
                    {bestScore.toLocaleString('vi-VN')}đ
                  </span>
                </span>
              )
            )}
          </div>

          <div className="mt-0.5 flex h-[2.15rem] flex-nowrap items-center sm:h-[2.35rem]">
            <div className="relative inline-flex items-baseline">
              {/* Radial starlight sparks bursting around the score digits */}
              {visiblePulse && sparks.length > 0 && (
                <span
                  key={`sparks-${visiblePulse.seq}`}
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 overflow-visible"
                >
                  {sparks.map((spark) => {
                    const style: SparkStyleVars = {
                      left: '50%',
                      top: '50%',
                      width: `${spark.sizePx}px`,
                      height: `${spark.sizePx}px`,
                      backgroundColor: spark.colorHex,
                      animationDelay: `${spark.delayMs}ms`,
                      borderRadius: spark.star ? '0px' : '999px',
                      clipPath: spark.star ? STAR_CLIP_PATH : undefined,
                      '--bb-dx': `${spark.dx}px`,
                      '--bb-dy': `${spark.dy}px`,
                    };
                    return (
                      <span
                        key={spark.id}
                        className={`bb-score-spark${motionFlagClass} absolute`}
                        style={style}
                      />
                    );
                  })}
                </span>
              )}

              <span
                ref={digitsRef}
                key={lastSeqRef.current}
                data-tier={visiblePulse?.tier ?? 'normal'}
                className={`bb-score-digits bb-score-pop${motionFlagClass}${
                  visiblePulse ? ' is-active' : ''
                }${
                  showShimmer ? ` bb-score-shimmer${motionFlagClass}` : ''
                } relative z-10 font-display text-[clamp(1.45rem,0.85rem_+_1.8dvh,2.125rem)] font-black leading-none tracking-tight tabular-nums`}
                style={digitStyle}
              >
                {displayedRef.current.toLocaleString('vi-VN')}
              </span>

              {/* Out-of-flow floating score delta badge so point gains never wrap Streak/Stage or shift the board */}
              {visiblePulse && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[calc(100%+6px)] top-1/2 z-20 -translate-y-1/2 whitespace-nowrap"
                >
                  <span
                    key={`delta-${visiblePulse.seq}`}
                    className={`bb-score-delta${motionFlagClass} inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-black leading-none tracking-tight sm:px-2 sm:text-xs`}
                    style={deltaStyle}
                  >
                    +{visiblePulse.points.toLocaleString('vi-VN')}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-nowrap items-center justify-end gap-1 sm:gap-2">
          <div
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-2 py-1 text-[11px] font-black transition-colors duration-300 sm:rounded-2xl sm:px-2.5 sm:py-1.5 sm:text-xs ${
              streak > 0
                ? stageVisual.streakActiveClass
                : 'border-white/10 bg-black/30 text-white/60'
            }`}
          >
            <Flame
              aria-hidden="true"
              className="h-3.5 w-3.5 shrink-0 sm:h-4 sm:w-4"
              style={{
                color: streak > 0 ? stageTheme.sweepColorHex : 'rgba(255,255,255,0.35)',
              }}
            />
            <span className="tabular-nums">Streak {streak}×</span>
          </div>

          <div
            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-xl border px-2 py-1 text-[11px] font-black transition-colors duration-300 sm:gap-1.5 sm:rounded-2xl sm:px-2.5 sm:py-1.5 sm:text-xs ${stageTheme.badgeClass}`}
          >
            {stageTheme.tier >= 8 ? (
              <Crown
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: stageTheme.accentHex }}
              />
            ) : stageTheme.tier >= 6 ? (
              <Sparkles
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0"
                style={{ color: stageTheme.accentHex }}
              />
            ) : null}
            <span>Stage {stageNumber}</span>
            {stageMultiplier > 1 && (
              <span
                className="rounded-md bg-white/15 px-1 py-0.5 text-[10px] font-black leading-none text-white tabular-nums"
                title={`Hệ số nhân điểm Stage ${stageNumber}`}
              >
                ×{Number.isInteger(stageMultiplier) ? stageMultiplier : stageMultiplier.toFixed(1)}
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
});
