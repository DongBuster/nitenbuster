import { memo, type CSSProperties, type ReactNode } from 'react';
import type { BoardStageTheme, StageVfxStyle } from '../engine/stages.ts';

interface StageBoardVipFrameProps {
  stageTheme: BoardStageTheme;
  reducedMotion: boolean;
}

interface StageBoardWatermarkProps {
  stageTheme: BoardStageTheme;
}

type MoteStyleVars = CSSProperties &
  Record<'--bb-mx' | '--bb-my' | '--bb-mote-dur', string>;

const MOTE_SLOTS: readonly {
  readonly id: string;
  readonly pos: string;
  readonly mx: string;
  readonly my: string;
  readonly dur: string;
  readonly delay: string;
  readonly sizePx: number;
}[] = [
  { id: 'm1', pos: '-left-2 top-[18%]', mx: '-5px', my: '-10px', dur: '4.4s', delay: '0s', sizePx: 7 },
  { id: 'm2', pos: '-right-2 top-[24%]', mx: '5px', my: '-9px', dur: '5.1s', delay: '0.6s', sizePx: 8 },
  { id: 'm3', pos: '-left-2.5 bottom-[24%]', mx: '-4px', my: '-11px', dur: '4.9s', delay: '1.2s', sizePx: 6 },
  { id: 'm4', pos: '-right-2.5 bottom-[18%]', mx: '6px', my: '-10px', dur: '5.5s', delay: '1.8s', sizePx: 7 },
  { id: 'm5', pos: 'left-[22%] -top-2', mx: '4px', my: '-8px', dur: '4.7s', delay: '0.9s', sizePx: 6 },
  { id: 'm6', pos: 'right-[22%] -bottom-2', mx: '-4px', my: '-8px', dur: '5.3s', delay: '1.5s', sizePx: 7 },
  { id: 'm7', pos: 'right-[20%] -top-2', mx: '5px', my: '-9px', dur: '4.2s', delay: '2.1s', sizePx: 8 },
  { id: 'm8', pos: 'left-[20%] -bottom-2', mx: '-5px', my: '-7px', dur: '5.0s', delay: '2.4s', sizePx: 6 },
  { id: 'm9', pos: '-left-2.5 top-[50%]', mx: '-6px', my: '-8px', dur: '4.6s', delay: '0.4s', sizePx: 7 },
  { id: 'm10', pos: '-right-2.5 top-[50%]', mx: '6px', my: '-8px', dur: '4.8s', delay: '1.6s', sizePx: 7 },
];

function getMoteClipPath(vfxStyle: StageVfxStyle): string | undefined {
  switch (vfxStyle) {
    case 'frost':
      return 'polygon(50% 0%, 93% 25%, 93% 75%, 50% 100%, 7% 75%, 7% 25%)';
    case 'royal':
    case 'cosmic':
      return 'polygon(50% 0%, 64% 36%, 100% 50%, 64% 64%, 50% 100%, 36% 64%, 0% 50%, 36% 36%)';
    case 'slash':
      return 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)';
    case 'blossom':
      return 'ellipse(46% 36% at 50% 50%)';
    case 'ember':
    default:
      return undefined;
  }
}

function renderSidePillarSvg(
  accentHex: string,
  sweepHex: string,
  winged: boolean,
): ReactNode {
  return (
    <svg
      className={winged ? 'h-[116px] w-[18px] sm:h-[144px] sm:w-[22px]' : 'h-[88px] w-[14px] sm:h-[108px] sm:w-[16px]'}
      viewBox="0 0 22 144"
      overflow="visible"
    >
      <path
        d="M11 8 V136"
        stroke={accentHex}
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeOpacity="0.88"
      />
      <path
        d="M11 22 L6 32 L11 42 M11 102 L6 112 L11 122"
        fill="none"
        stroke={sweepHex}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {winged && (
        <>
          <path
            d="M11 46 L2 60 L7 72 L2 84 L11 98"
            fill={`${accentHex}33`}
            stroke={sweepHex}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <circle cx="5" cy="72" r="2.2" fill="#FFFFFF" />
        </>
      )}
      <polygon
        points="11,60 16,72 11,84 6,72"
        fill={accentHex}
        stroke="#FFFFFF"
        strokeWidth="1.1"
      />
      <circle cx="11" cy="72" r="2.1" fill="#FFFFFF" />
    </svg>
  );
}

/**
 * Cumulative 5-Tier VIP architectural bezel layers around the 8x8 Block Blast board.
 * Strictly pointer-events-none and zero-layout-impact so 14.5-inch laptop sizing stays exact.
 */
export const StageBoardVipFrame = memo(function StageBoardVipFrame({
  stageTheme,
  reducedMotion,
}: StageBoardVipFrameProps) {
  const { tier, vipTier, accentHex, sweepColorHex, vfxStyle } = stageTheme;
  if (tier < 2) return null;

  const motionFlagClass = reducedMotion ? ' bb-no-motion' : '';
  const moteClip = getMoteClipPath(vfxStyle);
  const moteCount =
    vipTier >= 5 ? 10 : vipTier >= 4 ? 8 : vipTier >= 3 ? 4 : 0;
  const conicDurationSec =
    vipTier >= 5 ? '3.8s' : vipTier >= 4 ? '4.8s' : vipTier >= 3 ? '6.2s' : '9.2s';
  const conicOpacity =
    vipTier >= 5 ? 1 : vipTier >= 4 ? 0.94 : vipTier >= 3 ? 0.85 : 0.62;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-visible"
    >
      {/* Stage 2+: Escalating luminous inner bevel rim */}
      <div
        className="absolute inset-[3px] z-[5] rounded-[20px] border transition-colors duration-300"
        style={{
          borderColor: `${sweepColorHex}${vipTier >= 4 ? '88' : vipTier >= 2 ? '66' : '40'}`,
          boxShadow: `inset 0 0 ${8 + tier}px ${accentHex}${vipTier >= 4 ? '55' : vipTier >= 2 ? '3D' : '26'}`,
        }}
      />

      {/* Stage 2-3 (Tier 1 enhanced): Subtle 4-corner energy gleam dots */}
      {tier >= 2 && vipTier < 3 && (
        <>
          <span
            className="absolute -left-1 -top-1 z-20 h-2 w-2 rounded-full"
            style={{ backgroundColor: sweepColorHex, boxShadow: `0 0 ${8 + tier}px ${accentHex}` }}
          />
          <span
            className="absolute -right-1 -top-1 z-20 h-2 w-2 rounded-full"
            style={{ backgroundColor: sweepColorHex, boxShadow: `0 0 ${8 + tier}px ${accentHex}` }}
          />
          <span
            className="absolute -bottom-1 -left-1 z-20 h-2 w-2 rounded-full"
            style={{ backgroundColor: accentHex, boxShadow: `0 0 ${8 + tier}px ${accentHex}` }}
          />
          <span
            className="absolute -bottom-1 -right-1 z-20 h-2 w-2 rounded-full"
            style={{ backgroundColor: accentHex, boxShadow: `0 0 ${8 + tier}px ${accentHex}` }}
          />
        </>
      )}

      {/* Stage 4+ (VIP Tier 2+): GPU-compositor rotating conic light-trace border (accelerates & intensifies with tier) */}
      {vipTier >= 2 && (
        <div
          className="bb-vip-conic-mask absolute -inset-[2px] z-[15] overflow-hidden rounded-[25px]"
          style={{ opacity: conicOpacity }}
        >
          <div
            className={`bb-vip-conic-spin${motionFlagClass} absolute -inset-[45%]`}
            style={{
              animationDuration: conicDurationSec,
              background:
                vipTier >= 3
                  ? `conic-gradient(from 0deg, transparent 0deg, ${accentHex}CC 42deg, #FFFFFFF2 60deg, ${sweepColorHex}AA 78deg, transparent 128deg, transparent 190deg, ${accentHex}99 232deg, ${sweepColorHex}CC 255deg, transparent 305deg)`
                  : `conic-gradient(from 0deg, transparent 0deg, ${accentHex}99 36deg, ${sweepColorHex}DD 54deg, transparent 102deg, transparent 195deg, ${accentHex}77 235deg, transparent 285deg)`,
            }}
          />
        </div>
      )}

      {/* Stage 16-20 (VIP Tier 5): Counter-rotating secondary prism light-trace border */}
      {vipTier >= 5 && (
        <div className="bb-vip-conic-mask absolute -inset-[4px] z-[14] overflow-hidden rounded-[27px] opacity-80">
          <div
            className={`bb-vip-conic-spin-rev${motionFlagClass} absolute -inset-[45%]`}
            style={{
              background: `conic-gradient(from 90deg, transparent 0deg, ${sweepColorHex}BB 34deg, #FFFFFFEE 48deg, transparent 96deg, transparent 180deg, ${accentHex}BB 214deg, #FFFFFFCC 228deg, transparent 276deg)`,
            }}
          />
        </div>
      )}

      {/* Tier 3+ (Stage 7+): Sculpted left & right side pillars (winged at Tier 4+) */}
      {vipTier >= 3 && (
        <>
          <div className="absolute -left-[9px] top-1/2 z-20 -translate-y-1/2 sm:-left-[11px]">
            {renderSidePillarSvg(accentHex, sweepColorHex, vipTier >= 4)}
          </div>
          <div className="absolute -right-[9px] top-1/2 z-20 -translate-y-1/2 -scale-x-100 sm:-right-[11px]">
            {renderSidePillarSvg(accentHex, sweepColorHex, vipTier >= 4)}
          </div>
        </>
      )}

      {/* Tier 4+ (Stage 11+): Slow-rotating Mythic rune/orbit ring behind board */}
      {vipTier >= 4 && (
        <div className="absolute -inset-2.5 z-0 flex items-center justify-center overflow-visible opacity-55">
          <svg
            className={`bb-vip-rune-orbit${motionFlagClass} h-[106%] w-[106%]`}
            viewBox="0 0 240 240"
            overflow="visible"
          >
            <circle
              cx="120"
              cy="120"
              r="112"
              fill="none"
              stroke={accentHex}
              strokeWidth="1.2"
              strokeDasharray="6 8 2 8"
              strokeOpacity="0.65"
            />
            <circle
              cx="120"
              cy="120"
              r="105"
              fill="none"
              stroke={sweepColorHex}
              strokeWidth="0.8"
              strokeDasharray="2 14"
              strokeOpacity="0.55"
            />
            <polygon
              points="120,4 124,12 116,12"
              fill={sweepColorHex}
              fillOpacity="0.85"
            />
            <polygon
              points="120,236 124,228 116,228"
              fill={sweepColorHex}
              fillOpacity="0.85"
            />
            <polygon
              points="4,120 12,124 12,116"
              fill={accentHex}
              fillOpacity="0.85"
            />
            <polygon
              points="236,120 228,124 228,116"
              fill={accentHex}
              fillOpacity="0.85"
            />
          </svg>
        </div>
      )}

      {/* Stage 7+ (VIP Tier 3+): Ambient elemental floating motes around outer frame (4 -> 8 -> 10) */}
      {moteCount > 0 &&
        MOTE_SLOTS.slice(0, moteCount).map((mote, idx) => {
          const style: MoteStyleVars = {
            width: `${mote.sizePx}px`,
            height: `${mote.sizePx}px`,
            backgroundColor: idx % 2 === 0 ? accentHex : sweepColorHex,
            clipPath: moteClip,
            borderRadius: moteClip ? undefined : '999px',
            animationDelay: reducedMotion ? undefined : mote.delay,
            '--bb-mx': mote.mx,
            '--bb-my': mote.my,
            '--bb-mote-dur': mote.dur,
          };
          return (
            <span
              key={mote.id}
              className={`bb-vip-mote${motionFlagClass} absolute z-20 ${mote.pos}`}
              style={style}
            />
          );
        })}

      {/* Tier 5 (Stage 16-20): Sovereign multi-layered glowing crown + dual-pulse prism aura */}
      {vipTier >= 5 && (
        <>
          <div
            className={`bb-vip-sovereign-pulse${motionFlagClass} absolute -inset-1.5 z-0 rounded-[28px]`}
            style={{
              boxShadow: `0 0 32px ${accentHex}77, 0 0 54px ${sweepColorHex}44, inset 0 0 22px ${sweepColorHex}44`,
              border: `1.5px solid ${sweepColorHex}88`,
            }}
          />
          <div className="absolute -top-[16px] left-1/2 z-25 -translate-x-1/2 sm:-top-[18px]">
            <svg className="h-[18px] w-[72px] sm:h-[20px] sm:w-[86px]" viewBox="0 0 86 22" overflow="visible">
              <path
                d="M12 18 L24 7 L35 14 L43 2 L51 14 L62 7 L74 18 Z"
                fill={`${accentHex}55`}
                stroke={sweepColorHex}
                strokeWidth="1.6"
                strokeLinejoin="round"
              />
              <polygon
                points="43,4 47.5,11 43,18 38.5,11"
                fill="#FFFFFF"
                stroke={accentHex}
                strokeWidth="1"
              />
            </svg>
          </div>
        </>
      )}
    </div>
  );
});

/**
 * Subtle VIP watermark emblem rendered behind the 8x8 board cells (Tier 2+),
 * escalating from a simple centerpiece crest to an intricate Sovereign mandala.
 */
export const StageBoardWatermark = memo(function StageBoardWatermark({ stageTheme }: StageBoardWatermarkProps) {
  const { vipTier, accentHex, sweepColorHex, vfxStyle } = stageTheme;
  if (vipTier < 2) return null;

  const opacity = vipTier >= 5 ? 0.16 : vipTier >= 4 ? 0.13 : vipTier >= 3 ? 0.11 : 0.08;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center overflow-hidden rounded-xl"
    >
      <svg
        className="h-[68%] w-[68%]"
        viewBox="0 0 160 160"
        style={{ opacity }}
      >
        <circle
          cx="80"
          cy="80"
          r={vipTier >= 4 ? 64 : 52}
          fill="none"
          stroke={accentHex}
          strokeWidth="1.5"
          strokeDasharray={vipTier >= 3 ? '6 4' : undefined}
        />
        {vipTier >= 3 && (
          <polygon
            points="80,16 144,80 80,144 16,80"
            fill="none"
            stroke={sweepColorHex}
            strokeWidth="1.2"
          />
        )}
        {vipTier >= 4 && (
          <polygon
            points="80,22 130,51 130,109 80,138 30,109 30,51"
            fill="none"
            stroke={accentHex}
            strokeWidth="1.2"
          />
        )}
        {vipTier >= 5 && (
          <>
            <circle cx="80" cy="80" r="34" fill={`${accentHex}22`} stroke={sweepColorHex} strokeWidth="1.4" />
            <path
              d="M80 12 V148 M12 80 H148 M32 32 L128 128 M128 32 L32 128"
              stroke={sweepColorHex}
              strokeWidth="0.9"
              strokeOpacity="0.7"
            />
          </>
        )}
        {/* Elemental centerpiece sigil */}
        {vfxStyle === 'frost' ? (
          <polygon
            points="80,44 111,62 111,98 80,116 49,98 49,62"
            fill={`${sweepColorHex}28`}
            stroke={sweepColorHex}
            strokeWidth="1.8"
          />
        ) : vfxStyle === 'slash' ? (
          <path
            d="M44 116 Q80 68 120 42 Q94 84 44 116 Z"
            fill={`${accentHex}44`}
            stroke={sweepColorHex}
            strokeWidth="1.6"
          />
        ) : vfxStyle === 'blossom' ? (
          <g fill={`${accentHex}38`} stroke={sweepColorHex} strokeWidth="1.3">
            <circle cx="80" cy="58" r="14" />
            <circle cx="101" cy="73" r="14" />
            <circle cx="93" cy="97" r="14" />
            <circle cx="67" cy="97" r="14" />
            <circle cx="59" cy="73" r="14" />
            <circle cx="80" cy="80" r="8" fill={sweepColorHex} />
          </g>
        ) : (
          <polygon
            points="80,42 90,70 118,80 90,90 80,118 70,90 42,80 70,70"
            fill={`${accentHex}34`}
            stroke={sweepColorHex}
            strokeWidth="1.6"
          />
        )}
      </svg>
    </div>
  );
});
