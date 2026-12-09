import { memo } from 'react';
import { Crown, Sparkles } from 'lucide-react';
import {
  getStageScoreMultiplier,
  getStageVipLabel,
  type BoardStageTheme,
  type StageVfxStyle,
} from '../engine/stages.ts';

export interface StageTransitionEvent {
  readonly seq: number;
  readonly stageNumber: number;
  readonly stageTheme: BoardStageTheme;
  readonly pointsEarned?: number;
}

interface StageTransitionOverlayProps {
  transition: StageTransitionEvent;
  reducedMotion: boolean;
}

const PORTAL_CLASS_BY_STYLE: Record<StageVfxStyle, string> = {
  ember: 'bb-stage-portal-ember',
  frost: 'bb-stage-portal-frost',
  blossom: 'bb-stage-portal-blossom',
  royal: 'bb-stage-portal-royal',
  slash: 'bb-stage-portal-slash',
  cosmic: 'bb-stage-portal-cosmic',
};

function getPortalBackground(theme: BoardStageTheme): string {
  // Strictly 2-stop sRGB linear-gradients so Stage Up reuses cached analytic GPU shaders (0ms cold radial compile)
  const { vfxStyle, accentHex, sweepColorHex } = theme;
  switch (vfxStyle) {
    case 'ember':
      return `linear-gradient(0deg, ${accentHex}88, transparent)`;
    case 'frost':
      return `linear-gradient(135deg, ${sweepColorHex}88, ${accentHex}24)`;
    case 'blossom':
      return `linear-gradient(125deg, ${accentHex}77, transparent)`;
    case 'royal':
      return `linear-gradient(90deg, ${sweepColorHex}88, ${accentHex}44)`;
    case 'slash':
      return `linear-gradient(180deg, ${sweepColorHex}AA, transparent)`;
    case 'cosmic':
    default:
      return `linear-gradient(135deg, ${accentHex}88, ${sweepColorHex}28)`;
  }
}

/**
 * Non-blocking (~1.15s) elemental stage-up portal & VIP emblem banner
 * rendered over the 8x8 board on Stage transitions without interrupting drag input.
 */
export const StageTransitionOverlay = memo(function StageTransitionOverlay({
  transition,
  reducedMotion,
}: StageTransitionOverlayProps) {
  const { stageNumber, stageTheme } = transition;
  const motionFlagClass = reducedMotion ? ' bb-no-motion' : '';
  const portalClass = PORTAL_CLASS_BY_STYLE[stageTheme.vfxStyle];
  const multiplier = getStageScoreMultiplier(stageNumber);
  const multiplierLabel = Number.isInteger(multiplier)
    ? `${multiplier}`
    : multiplier.toFixed(1);
  const vipLabel = getStageVipLabel(stageTheme.vipTier);

  return (
    <div
      key={`stage-transition-${transition.seq}`}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-45 overflow-hidden rounded-[inherit]"
    >
      {/* Elemental portal sweep layer (no polygon clip-path to avoid cold stencil shader stalls) */}
      <div
        className={`${portalClass}${motionFlagClass} absolute -inset-4 rounded-3xl`}
        style={{
          background: getPortalBackground(stageTheme),
        }}
      />

      {/* Secondary slash highlight for sword/eclipse themes */}
      {stageTheme.vfxStyle === 'slash' && (
        <div
          className={`bb-stage-portal-slash${motionFlagClass} absolute inset-x-0 top-1/2 h-4 -translate-y-1/2 rounded-full bg-white/85`}
          style={{
            animationDelay: reducedMotion ? undefined : '70ms',
          }}
        />
      )}

      {/* Frame upgrade surge ring */}
      <div
        className={`bb-stage-morph-ring${motionFlagClass} absolute inset-0 rounded-[inherit] border-2`}
        style={{
          borderColor: stageTheme.sweepColorHex,
        }}
      />

      {/* Centered Stage Up + VIP Tier emblem banner */}
      <div
        className={`bb-stage-banner-enter${motionFlagClass} absolute left-1/2 top-1/2 z-50 flex w-[84%] max-w-[320px] flex-col items-center rounded-2xl border-2 px-4 py-2.5 text-center`}
        style={{
          transform: reducedMotion ? 'translate(-50%, -50%)' : undefined,
          borderColor: `${stageTheme.sweepColorHex}EE`,
          backgroundColor: 'rgba(13, 8, 17, 0.96)',
        }}
      >
        <div
          className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black uppercase tracking-widest"
          style={{
            borderColor: `${stageTheme.accentHex}AA`,
            backgroundColor: `${stageTheme.accentHex}28`,
            color: stageTheme.sweepColorHex,
          }}
        >
          {stageTheme.vipTier >= 4 ? (
            <Crown className="h-3 w-3" />
          ) : (
            <Sparkles className="h-3 w-3" />
          )}
          <span>{vipLabel}</span>
        </div>

        <div className="mt-1 font-display text-xl font-black uppercase tracking-tight text-white sm:text-2xl">
          STAGE {stageNumber}
        </div>

        <div className="text-xs font-extrabold text-white/90 sm:text-sm">
          {stageTheme.name}
        </div>

        <div
          className="mt-1 inline-flex flex-wrap items-center justify-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wider text-white tabular-nums"
          style={{
            backgroundColor: `${stageTheme.accentHex}38`,
          }}
        >
          {transition.pointsEarned && transition.pointsEarned > 0 ? (
            <span>ALL CLEAR +{transition.pointsEarned.toLocaleString('vi-VN')} ·</span>
          ) : null}
          <span>×{multiplierLabel} Điểm</span>
        </div>
      </div>
    </div>
  );
});
