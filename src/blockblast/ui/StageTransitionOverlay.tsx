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
  const { vfxStyle, accentHex, sweepColorHex } = theme;
  switch (vfxStyle) {
    case 'ember':
      return `linear-gradient(0deg, ${accentHex}99 0%, ${sweepColorHex}55 48%, transparent 100%)`;
    case 'frost':
      return `radial-gradient(circle at 50% 50%, #FFFFFFAA 0%, ${sweepColorHex}88 32%, ${accentHex}44 66%, transparent 88%)`;
    case 'blossom':
      return `linear-gradient(125deg, transparent 8%, ${accentHex}77 42%, ${sweepColorHex}88 56%, transparent 92%)`;
    case 'royal':
      return `linear-gradient(90deg, ${accentHex}77 0%, ${sweepColorHex}AA 50%, ${accentHex}77 100%)`;
    case 'slash':
      return `linear-gradient(180deg, transparent 36%, ${accentHex}CC 46%, #FFFFFFF2 50%, ${sweepColorHex}CC 54%, transparent 64%)`;
    case 'cosmic':
    default:
      return `conic-gradient(from 0deg at 50% 50%, ${accentHex}88, ${sweepColorHex}AA, #FFFFFF99, ${accentHex}88)`;
  }
}

/**
 * Non-blocking (~1.15s) elemental stage-up portal & VIP emblem banner
 * rendered over the 8x8 board on Stage transitions without interrupting drag input.
 */
export function StageTransitionOverlay({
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
      {/* Elemental portal sweep layer */}
      <div
        className={`${portalClass}${motionFlagClass} absolute -inset-4`}
        style={{
          background: getPortalBackground(stageTheme),
          clipPath:
            stageTheme.vfxStyle === 'frost'
              ? 'polygon(50% 2%, 95% 26%, 95% 74%, 50% 98%, 5% 74%, 5% 26%)'
              : undefined,
        }}
      />

      {/* Secondary slash highlight for sword/eclipse themes */}
      {stageTheme.vfxStyle === 'slash' && (
        <div
          className={`bb-stage-portal-slash${motionFlagClass} absolute -inset-6`}
          style={{
            background: `linear-gradient(180deg, transparent 44%, #FFFFFF 50%, transparent 56%)`,
            boxShadow: `0 0 28px ${stageTheme.accentHex}`,
            animationDelay: reducedMotion ? undefined : '70ms',
          }}
        />
      )}

      {/* Frame upgrade surge ring */}
      <div
        className={`bb-stage-morph-ring${motionFlagClass} absolute inset-0 rounded-[inherit] border-2`}
        style={{
          borderColor: stageTheme.sweepColorHex,
          boxShadow: `inset 0 0 28px ${stageTheme.accentHex}AA, 0 0 32px ${stageTheme.accentHex}88`,
        }}
      />

      {/* Centered Stage Up + VIP Tier emblem banner (no backdrop-blur during animation to keep 60fps) */}
      <div
        className={`bb-stage-banner-enter${motionFlagClass} absolute left-1/2 top-1/2 z-50 flex w-[84%] max-w-[320px] flex-col items-center rounded-2xl border-2 px-4 py-2.5 text-center shadow-2xl`}
        style={{
          transform: reducedMotion ? 'translate(-50%, -50%)' : undefined,
          borderColor: `${stageTheme.sweepColorHex}EE`,
          background: `linear-gradient(180deg, rgba(16,10,20,0.96) 0%, rgba(10,6,14,0.98) 100%)`,
          boxShadow: `0 16px 36px rgba(0,0,0,0.75), 0 0 24px ${stageTheme.accentHex}77`,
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

        <div
          className="mt-1 font-display text-xl font-black uppercase tracking-tight text-white sm:text-2xl"
          style={{
            textShadow: `0 2px 14px ${stageTheme.accentHex}`,
          }}
        >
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
}
