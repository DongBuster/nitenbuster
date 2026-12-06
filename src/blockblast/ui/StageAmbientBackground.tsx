import { memo, type CSSProperties } from 'react';
import type { BoardStageTheme, StageVfxStyle } from '../engine/stages.ts';

export interface StageAmbientBackgroundProps {
  stageTheme: BoardStageTheme;
  reducedMotion: boolean;
}

type BgMoteStyleVars = CSSProperties &
  Record<'--bb-bg-drift-x' | '--bb-bg-dur', string>;

interface BgMoteSeed {
  readonly id: string;
  readonly leftPct: number;
  readonly topPct: number;
  readonly sizePx: number;
  readonly driftX: string;
  readonly dur: string;
  readonly delay: string;
}

const BG_MOTE_SEEDS: readonly BgMoteSeed[] = [
  { id: 'bm1', leftPct: 6, topPct: 82, sizePx: 5, driftX: '18px', dur: '9.5s', delay: '0s' },
  { id: 'bm2', leftPct: 14, topPct: 64, sizePx: 7, driftX: '-14px', dur: '11.2s', delay: '-2.1s' },
  { id: 'bm3', leftPct: 22, topPct: 88, sizePx: 6, driftX: '22px', dur: '10.4s', delay: '-4.3s' },
  { id: 'bm4', leftPct: 31, topPct: 76, sizePx: 4, driftX: '-18px', dur: '8.8s', delay: '-1.4s' },
  { id: 'bm5', leftPct: 42, topPct: 91, sizePx: 6, driftX: '15px', dur: '12.0s', delay: '-6.2s' },
  { id: 'bm6', leftPct: 54, topPct: 84, sizePx: 5, driftX: '-16px', dur: '9.8s', delay: '-3.5s' },
  { id: 'bm7', leftPct: 66, topPct: 74, sizePx: 7, driftX: '20px', dur: '11.6s', delay: '-5.1s' },
  { id: 'bm8', leftPct: 75, topPct: 89, sizePx: 5, driftX: '-22px', dur: '9.2s', delay: '-0.8s' },
  { id: 'bm9', leftPct: 84, topPct: 71, sizePx: 6, driftX: '14px', dur: '10.9s', delay: '-7.0s' },
  { id: 'bm10', leftPct: 92, topPct: 85, sizePx: 5, driftX: '-15px', dur: '8.6s', delay: '-2.7s' },
  { id: 'bm11', leftPct: 10, topPct: 38, sizePx: 4, driftX: '12px', dur: '12.4s', delay: '-4.9s' },
  { id: 'bm12', leftPct: 19, topPct: 26, sizePx: 6, driftX: '-16px', dur: '10.1s', delay: '-8.2s' },
  { id: 'bm13', leftPct: 36, topPct: 34, sizePx: 5, driftX: '18px', dur: '11.5s', delay: '-1.9s' },
  { id: 'bm14', leftPct: 48, topPct: 22, sizePx: 7, driftX: '-12px', dur: '13.0s', delay: '-5.8s' },
  { id: 'bm15', leftPct: 61, topPct: 31, sizePx: 5, driftX: '16px', dur: '9.7s', delay: '-3.1s' },
  { id: 'bm16', leftPct: 78, topPct: 24, sizePx: 6, driftX: '-20px', dur: '11.1s', delay: '-6.6s' },
  { id: 'bm17', leftPct: 88, topPct: 42, sizePx: 5, driftX: '14px', dur: '10.6s', delay: '-0.5s' },
  { id: 'bm18', leftPct: 95, topPct: 58, sizePx: 6, driftX: '-18px', dur: '9.4s', delay: '-4.0s' },
  { id: 'bm19', leftPct: 4, topPct: 55, sizePx: 6, driftX: '20px', dur: '10.8s', delay: '-7.5s' },
  { id: 'bm20', leftPct: 27, topPct: 52, sizePx: 4, driftX: '-12px', dur: '12.2s', delay: '-2.3s' },
  { id: 'bm21', leftPct: 72, topPct: 50, sizePx: 5, driftX: '16px', dur: '11.8s', delay: '-8.8s' },
  { id: 'bm22', leftPct: 82, topPct: 14, sizePx: 7, driftX: '-14px', dur: '12.6s', delay: '-3.7s' },
  { id: 'bm23', leftPct: 16, topPct: 12, sizePx: 5, driftX: '15px', dur: '10.3s', delay: '-6.0s' },
  { id: 'bm24', leftPct: 58, topPct: 14, sizePx: 6, driftX: '-17px', dur: '11.4s', delay: '-1.1s' },
];

function getBgMoteClip(vfxStyle: StageVfxStyle): string | undefined {
  switch (vfxStyle) {
    case 'frost':
      return 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';
    case 'royal':
    case 'cosmic':
      return 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)';
    case 'slash':
      return 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
    case 'blossom':
      return 'ellipse(46% 34% at 50% 50%)';
    case 'ember':
    default:
      return undefined;
  }
}

/**
 * Progressive full-viewport ambient background for Block Blast PAWS.
 * Escalates smoothly from Stage 1 (warm subtle glow) up to Stage 20
 * (nebula orbs, atmospheric grid, floating elemental motes, arcane halo, and sovereign prism rays).
 */
export const StageAmbientBackground = memo(function StageAmbientBackground({
  stageTheme,
  reducedMotion,
}: StageAmbientBackgroundProps) {
  const { tier, vipTier, accentHex, sweepColorHex, vfxStyle } = stageTheme;
  const motionFlagClass = reducedMotion ? ' bb-no-motion' : '';

  // Continuous 0..1 intensity curve from Stage 1 -> Stage 20
  const progress = Math.min(1, Math.max(0, (tier - 1) / 19));
  const topGlowAlpha = Math.round((0.14 + progress * 0.24) * 255)
    .toString(16)
    .padStart(2, '0');
  const sideGlowAlpha = Math.round((0.08 + progress * 0.18) * 255)
    .toString(16)
    .padStart(2, '0');
  const bottomGlowAlpha = Math.round((0.05 + progress * 0.16) * 255)
    .toString(16)
    .padStart(2, '0');

  // Escalate ambient floating particle count progressively starting from Stage 5
  const moteCount =
    tier < 5
      ? 0
      : Math.min(BG_MOTE_SEEDS.length, 6 + Math.floor((tier - 4) * 1.2));
  const moteClip = getBgMoteClip(vfxStyle);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-700"
    >
      {/* Layer 1 (Stage 1+): Dynamic stage-tinted atmospheric wash */}
      <div
        className="absolute inset-0 transition-[background] duration-700"
        style={{
          background: [
            `radial-gradient(circle at 18% 0%, ${accentHex}${topGlowAlpha} 0%, transparent 48%)`,
            `radial-gradient(circle at 84% 4%, ${sweepColorHex}${sideGlowAlpha} 0%, transparent 46%)`,
            `radial-gradient(circle at 52% 100%, ${accentHex}${bottomGlowAlpha} 0%, transparent 54%)`,
            'linear-gradient(180deg, #19100b 0%, #100907 100%)',
          ].join(', '),
        }}
      />

      {/* Layer 2 (Stage 2+): Slow drifting luminous aurora orbs */}
      {tier >= 2 && (
        <>
          <div
            className={`bb-bg-orb-drift${motionFlagClass} absolute -left-24 -top-24 rounded-full blur-3xl transition-colors duration-700`}
            style={{
              width: `${280 + tier * 10}px`,
              height: `${280 + tier * 10}px`,
              backgroundColor: accentHex,
              opacity: 0.08 + progress * 0.16,
            }}
          />
          <div
            className={`bb-bg-orb-drift${motionFlagClass} absolute -bottom-28 -right-24 rounded-full blur-3xl transition-colors duration-700`}
            style={{
              width: `${300 + tier * 11}px`,
              height: `${300 + tier * 11}px`,
              backgroundColor: sweepColorHex,
              opacity: 0.06 + progress * 0.14,
              animationDelay: reducedMotion ? undefined : '-6s',
            }}
          />
        </>
      )}

      {/* Layer 3 (Stage 4+ / VIP Tier 2+): Subtle stage-colored geometric mesh & center spotlight */}
      {vipTier >= 2 && (
        <div
          className="absolute inset-0 transition-opacity duration-700"
          style={{
            opacity: 0.06 + progress * 0.1,
            backgroundImage: `linear-gradient(${accentHex}33 1px, transparent 1px), linear-gradient(90deg, ${sweepColorHex}26 1px, transparent 1px)`,
            backgroundSize: '56px 56px',
            maskImage:
              'radial-gradient(ellipse 75% 70% at 55% 48%, #000 18%, transparent 78%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 75% 70% at 55% 48%, #000 18%, transparent 78%)',
          }}
        />
      )}

      {/* Layer 4 (Stage 11+ / VIP Tier 4+): Giant subtle rotating arcane ring behind playfield */}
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

      {/* Layer 5 (Stage 16-20 / VIP Tier 5): Sovereign diagonal prismatic aurora curtain */}
      {vipTier >= 5 && (
        <div
          className={`bb-vip-sovereign-pulse${motionFlagClass} absolute inset-0`}
          style={{
            background: `conic-gradient(from 140deg at 60% 42%, transparent 0deg, ${accentHex}24 40deg, ${sweepColorHex}1C 72deg, transparent 130deg, transparent 210deg, ${sweepColorHex}1E 255deg, ${accentHex}22 295deg, transparent 345deg)`,
          }}
        />
      )}

      {/* Layer 6 (Stage 5+): Escalating ambient floating elemental particles */}
      {moteCount > 0 &&
        BG_MOTE_SEEDS.slice(0, moteCount).map((mote, idx) => {
          const color = idx % 2 === 0 ? accentHex : sweepColorHex;
          const style: BgMoteStyleVars = {
            left: `${mote.leftPct}%`,
            top: `${mote.topPct}%`,
            width: `${mote.sizePx}px`,
            height: `${mote.sizePx}px`,
            backgroundColor: color,
            clipPath: moteClip,
            borderRadius: moteClip ? undefined : '999px',
            boxShadow: `0 0 ${6 + vipTier * 2}px ${color}`,
            animationDelay: reducedMotion ? undefined : mote.delay,
            '--bb-bg-drift-x': mote.driftX,
            '--bb-bg-dur': mote.dur,
          };
          return (
            <span
              key={mote.id}
              className={`bb-bg-mote${motionFlagClass} absolute`}
              style={style}
            />
          );
        })}
    </div>
  );
});
