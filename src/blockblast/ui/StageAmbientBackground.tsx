import { memo, type CSSProperties } from 'react';
import type { BoardStageTheme } from '../engine/stages.ts';

export interface StageAmbientBackgroundProps {
  stageTheme: BoardStageTheme;
  reducedMotion: boolean;
}

interface BgMoteSeed {
  readonly id: string;
  readonly leftPct: number;
  readonly topPct: number;
  readonly sizePx: number;
  readonly flipX: boolean;
  readonly dur: string;
  readonly delay: string;
}

const BG_MOTE_SEEDS: readonly BgMoteSeed[] = [
  { id: 'bm1', leftPct: 6, topPct: 82, sizePx: 5, flipX: false, dur: '9.5s', delay: '0s' },
  { id: 'bm2', leftPct: 14, topPct: 64, sizePx: 7, flipX: true, dur: '11.2s', delay: '-2.1s' },
  { id: 'bm3', leftPct: 22, topPct: 88, sizePx: 6, flipX: false, dur: '10.4s', delay: '-4.3s' },
  { id: 'bm4', leftPct: 31, topPct: 76, sizePx: 4, flipX: true, dur: '8.8s', delay: '-1.4s' },
  { id: 'bm5', leftPct: 42, topPct: 91, sizePx: 6, flipX: false, dur: '12.0s', delay: '-6.2s' },
  { id: 'bm6', leftPct: 54, topPct: 84, sizePx: 5, flipX: true, dur: '9.8s', delay: '-3.5s' },
  { id: 'bm7', leftPct: 66, topPct: 74, sizePx: 7, flipX: false, dur: '11.6s', delay: '-5.1s' },
  { id: 'bm8', leftPct: 75, topPct: 89, sizePx: 5, flipX: true, dur: '9.2s', delay: '-0.8s' },
  { id: 'bm9', leftPct: 84, topPct: 71, sizePx: 6, flipX: false, dur: '10.9s', delay: '-7.0s' },
  { id: 'bm10', leftPct: 92, topPct: 85, sizePx: 5, flipX: true, dur: '8.6s', delay: '-2.7s' },
  { id: 'bm11', leftPct: 10, topPct: 38, sizePx: 4, flipX: false, dur: '12.4s', delay: '-4.9s' },
  { id: 'bm12', leftPct: 19, topPct: 26, sizePx: 6, flipX: true, dur: '10.1s', delay: '-8.2s' },
];

/**
 * Progressive full-viewport ambient background for Block Blast PAWS.
 * Strictly uses 2-stop sRGB linear-gradients (no radial/conic shaders, masks, or
 * polygon clip-paths) so Stage transitions reuse cached Skia shaders with 0ms raster stall.
 */
export const StageAmbientBackground = memo(function StageAmbientBackground({
  stageTheme,
  reducedMotion,
}: StageAmbientBackgroundProps) {
  const { tier, vipTier, accentHex, sweepColorHex } = stageTheme;
  const motionFlagClass = reducedMotion ? ' bb-no-motion' : '';

  const progress = Math.min(1, Math.max(0, (tier - 1) / 19));
  const moteCount =
    tier < 5
      ? 0
      : Math.min(BG_MOTE_SEEDS.length, 4 + Math.floor((tier - 4) * 0.6));

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      style={{
        background: 'linear-gradient(180deg, #19100b, #100907)',
      }}
    >
      {/* Layer 1 & 2: Luminous 2-stop linear aurora orbs (reuses cached 2-stop linear Skia shader — 0ms cold radial stall) */}
      <div
        className={`${tier >= 2 ? `bb-bg-orb-drift${motionFlagClass} ` : ''}absolute -left-24 -top-24 rounded-full`}
        style={{
          width: '360px',
          height: '360px',
          background: `linear-gradient(135deg, ${accentHex}66, transparent)`,
          opacity: tier === 1 ? 0.2 : 0.24 + progress * 0.22,
        }}
      />
      <div
        className={`${tier >= 2 ? `bb-bg-orb-drift${motionFlagClass} ` : ''}absolute -bottom-28 -right-24 rounded-full`}
        style={{
          width: '380px',
          height: '380px',
          background: `linear-gradient(315deg, ${sweepColorHex}5E, transparent)`,
          opacity: tier === 1 ? 0.14 : 0.18 + progress * 0.2,
          animationDelay: reducedMotion ? undefined : '-6s',
        }}
      />

      {/* Layer 3 (Stage 11+ / VIP Tier 4+): Subtle rotating arcane ring behind playfield */}
      {vipTier >= 4 && (
        <div className="absolute inset-0 flex items-center justify-center">
          <svg
            className={`bb-vip-rune-orbit${motionFlagClass} h-[min(92vmin,820px)] w-[min(92vmin,820px)]`}
            viewBox="0 0 400 400"
            style={{ opacity: vipTier >= 5 ? 0.16 : 0.1 }}
          >
            <circle
              cx="200"
              cy="200"
              r="176"
              fill="none"
              stroke={accentHex}
              strokeWidth="1.2"
              strokeDasharray="10 14 3 14"
            />
            <circle
              cx="200"
              cy="200"
              r="148"
              fill="none"
              stroke={sweepColorHex}
              strokeWidth="0.9"
              strokeDasharray="4 18"
            />
            <polygon
              points="200,26 350,200 200,374 50,200"
              fill="none"
              stroke={accentHex}
              strokeWidth="0.8"
              strokeOpacity="0.65"
            />
          </svg>
        </div>
      )}

      {/* Layer 4 (Stage 16-20 / VIP Tier 5): Sovereign 2-stop diagonal aurora wash */}
      {vipTier >= 5 && (
        <div
          className={`bb-vip-sovereign-pulse${motionFlagClass} absolute inset-0`}
          style={{
            background: `linear-gradient(135deg, ${accentHex}24, ${sweepColorHex}1A)`,
          }}
        />
      )}

      {/* Layer 5 (Stage 5+): Escalating ambient floating elemental particles (compositor-only, zero CSS var keyframes) */}
      {moteCount > 0 &&
        BG_MOTE_SEEDS.slice(0, moteCount).map((mote, idx) => {
          const color = idx % 2 === 0 ? accentHex : sweepColorHex;
          const innerStyle: CSSProperties = {
            width: `${mote.sizePx}px`,
            height: `${mote.sizePx}px`,
            backgroundColor: color,
            borderRadius: idx % 2 === 0 ? '2px' : '999px',
            animationDuration: reducedMotion ? undefined : mote.dur,
            animationDelay: reducedMotion ? undefined : mote.delay,
          };
          return (
            <span
              key={mote.id}
              className="absolute"
              style={{
                left: `${mote.leftPct}%`,
                top: `${mote.topPct}%`,
                transform: mote.flipX ? 'scaleX(-1)' : undefined,
              }}
            >
              <span
                className={`bb-bg-mote${motionFlagClass} block`}
                style={innerStyle}
              />
            </span>
          );
        })}
    </div>
  );
});
