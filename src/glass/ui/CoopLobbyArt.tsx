import { useId, useMemo } from 'react';
import type { CoopLevelNumber, CoopMapId } from '../../coop/maps/registry';
import { GLASS_MAP_THEMES, getGlassCourseForStage } from '../sim/levels';
import {
  BLUEPRINT_HEIGHT,
  BLUEPRINT_WIDTH,
  projectCourseToBlueprint,
  type BlueprintConveyorDir,
  type BlueprintCourseModel,
} from './levelBlueprintModel';

export interface CoopMapAbstractArtProps {
  packId: string;
  accentHex: string;
  selected?: boolean;
}

export interface CoopLevelBlueprintArtProps {
  actionId: CoopMapId;
  mapPackId: string;
  level: CoopLevelNumber;
  accentHex: string;
  comingSoon?: boolean;
  locked?: boolean;
}

/** Stylized vector banner illustration for each of the 6 Tier-2 Co-op Map Packs. */
export function CoopMapAbstractArt({
  packId,
  accentHex,
  selected = false,
}: CoopMapAbstractArtProps) {
  const uid = useId().replace(/:/g, '');
  const skyGrad = `${uid}-sky`;
  const glowGrad = `${uid}-glow`;

  return (
    <div
      className={`relative mb-2 h-16 w-full overflow-hidden rounded-xl border transition-colors motion-reduce:transition-none sm:h-[4.25rem] ${
        selected ? 'border-white/30' : 'border-white/10'
      }`}
      style={{ backgroundColor: '#07111e' }}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox="0 0 240 76"
        className="h-full w-full block"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id={glowGrad} cx="50%" cy="22%" r="65%">
            <stop offset="0%" stopColor={accentHex} stopOpacity="0.34" />
            <stop offset="100%" stopColor={accentHex} stopOpacity="0" />
          </radialGradient>

          {packId === 'cabin_bridge' && (
            <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0f283b" />
              <stop offset="65%" stopColor="#163c52" />
              <stop offset="100%" stopColor="#0b1824" />
            </linearGradient>
          )}
          {packId === 'sky_scaffold' && (
            <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#261730" />
              <stop offset="60%" stopColor="#3c2220" />
              <stop offset="100%" stopColor="#111623" />
            </linearGradient>
          )}
          {packId === 'candy_factory' && (
            <linearGradient id={skyGrad} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#351439" />
              <stop offset="55%" stopColor="#211842" />
              <stop offset="100%" stopColor="#120d26" />
            </linearGradient>
          )}
          {packId === 'glacier_river' && (
            <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0b2840" />
              <stop offset="100%" stopColor="#071726" />
            </linearGradient>
          )}
          {packId === 'lantern_peaks' && (
            <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0b2c25" />
              <stop offset="100%" stopColor="#0b1919" />
            </linearGradient>
          )}
          {packId === 'frost_mine' && (
            <linearGradient id={skyGrad} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#1c1138" />
              <stop offset="100%" stopColor="#0c081c" />
            </linearGradient>
          )}
        </defs>

        <rect width="240" height="76" fill={`url(#${skyGrad})`} />
        <rect width="240" height="76" fill={`url(#${glowGrad})`} />

        {packId === 'cabin_bridge' && (
          <g>
            {/* Mountain range + aurora ribbon */}
            <path
              d="M0 54 L28 24 L58 46 L94 18 L128 45 L168 20 L204 42 L240 22 L240 76 L0 76 Z"
              fill="#0d2233"
            />
            <path
              d="M12 18 Q72 4 128 16 T232 10"
              fill="none"
              stroke="#5eead4"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeOpacity="0.45"
            />
            {/* Pine silhouettes */}
            <path d="M18 54 L25 38 L32 54 Z M198 54 L206 36 L214 54 Z M214 56 L221 41 L228 56 Z" fill="#164e63" />
            {/* Snowy chasm & arched wooden cabin bridge */}
            <path d="M0 53 Q120 44 240 53 L240 76 L0 76 Z" fill="#081521" />
            <path d="M14 55 L226 55" stroke="#a1623b" strokeWidth="6" strokeLinecap="round" />
            <path d="M16 52 L224 52" stroke="#e0f2fe" strokeWidth="1.6" strokeLinecap="round" opacity="0.85" />
            {/* Bridge posts & suspension cables */}
            <path d="M36 41 Q120 51 204 41" fill="none" stroke="#38bdf8" strokeWidth="1.2" opacity="0.7" />
            <line x1="36" y1="40" x2="36" y2="58" stroke="#c27a4d" strokeWidth="2.4" />
            <line x1="204" y1="40" x2="204" y2="58" stroke="#c27a4d" strokeWidth="2.4" />
            {/* Glowing lanterns + pendulum */}
            <circle cx="36" cy="39" r="3" fill="#fde047" />
            <circle cx="204" cy="39" r="3" fill="#fde047" />
            <line x1="158" y1="10" x2="170" y2="39" stroke="#fbbf24" strokeWidth="1.3" strokeOpacity="0.75" />
            <circle cx="170" cy="41" r="4.2" fill="#fb7185" stroke="#fef08a" strokeWidth="1" />
            {/* Players carrying sparkling glass pane */}
            <circle cx="88" cy="48" r="3.6" fill="#fbbf24" />
            <circle cx="122" cy="48" r="3.6" fill="#38bdf8" />
            <line x1="88" y1="44" x2="122" y2="44" stroke="#a5f3fc" strokeWidth="3.2" strokeLinecap="round" />
            {/* Falling snowflakes */}
            <circle cx="58" cy="24" r="1.1" fill="#e0f2fe" opacity="0.8" />
            <circle cx="144" cy="28" r="1.3" fill="#e0f2fe" opacity="0.7" />
            <circle cx="186" cy="18" r="1" fill="#e0f2fe" opacity="0.85" />
          </g>
        )}

        {packId === 'sky_scaffold' && (
          <g>
            {/* Distant steel towers */}
            <rect x="18" y="24" width="22" height="52" fill="#181f30" />
            <rect x="48" y="34" width="18" height="42" fill="#141a29" />
            <rect x="174" y="20" width="28" height="56" fill="#181f30" />
            <rect x="208" y="32" width="18" height="44" fill="#141a29" />
            <circle cx="29" cy="24" r="1.8" fill="#fb7185" />
            <circle cx="188" cy="20" r="1.8" fill="#fb7185" />
            {/* Crane boom & rotating counterweight */}
            <line x1="66" y1="68" x2="66" y2="12" stroke="#f59e0b" strokeWidth="2.8" />
            <line x1="42" y1="16" x2="162" y2="16" stroke="#fbbf24" strokeWidth="2.6" strokeLinecap="round" />
            <line x1="66" y1="12" x2="132" y2="16" stroke="#fde68a" strokeWidth="1" opacity="0.75" />
            <line x1="142" y1="16" x2="142" y2="38" stroke="#e2e8f0" strokeWidth="1.2" strokeDasharray="2 1.5" />
            <rect x="135" y="38" width="14" height="5" rx="1.2" fill="#f97316" />
            {/* Stepped scaffold decks + elevator indicator */}
            <rect x="14" y="54" width="70" height="5" rx="1.5" fill="#475569" stroke="#f59e0b" strokeWidth="1" />
            <rect x="86" y="45" width="22" height="4" rx="1.5" fill="#38bdf8" />
            <path d="M97 56 L97 38 M93.5 41.5 L97 38 L100.5 41.5" fill="none" stroke="#38bdf8" strokeWidth="1.6" strokeLinecap="round" />
            <rect x="114" y="37" width="96" height="5" rx="1.5" fill="#64748b" stroke="#fbbf24" strokeWidth="1" />
            {/* Fragile warning plank */}
            <rect x="150" y="37" width="20" height="5" rx="1" fill="#fb7185" stroke="#fef08a" strokeWidth="0.9" strokeDasharray="3 1.5" />
            {/* Glass carriers */}
            <circle cx="122" cy="31" r="3.4" fill="#fbbf24" />
            <circle cx="144" cy="31" r="3.4" fill="#38bdf8" />
            <line x1="122" y1="27.5" x2="144" y2="27.5" stroke="#a5f3fc" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        )}

        {packId === 'candy_factory' && (
          <g>
            {/* Giant neon lollipop & mint arches */}
            <rect x="26" y="34" width="3" height="24" fill="#e2e8f0" />
            <circle cx="27.5" cy="24" r="12" fill="#f472b6" stroke="#fde047" strokeWidth="2.4" />
            <path d="M21 24 A6.5 6.5 0 1 1 34 24 A3.5 3.5 0 1 1 27 24" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" />
            <rect x="188" y="30" width="28" height="46" rx="4" fill="#2e1650" stroke="#5eead4" strokeWidth="1.2" />
            <circle cx="202" cy="40" r="5" fill="#2dd4bf" opacity="0.85" />
            {/* Conveyor track deck + chevron arrows */}
            <rect x="10" y="51" width="220" height="9" rx="4.5" fill="#701a75" stroke="#f472b6" strokeWidth="1.3" />
            <path
              d="M36 55.5 L42 53 L36 50.5 M56 55.5 L62 53 L56 50.5 M164 55.5 L170 53 L164 50.5 M184 55.5 L190 53 L184 50.5"
              transform="translate(0, 2.5)"
              fill="none"
              stroke="#5eead4"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
            {/* Candy Piston smashing down from top gantry */}
            <rect x="102" y="0" width="28" height="10" fill="#be185d" />
            <line x1="116" y1="10" x2="116" y2="24" stroke="#94a3b8" strokeWidth="3.5" />
            <rect x="98" y="23" width="36" height="11" rx="2.5" fill="#f43f5e" stroke="#fde047" strokeWidth="1.4" />
            {/* Mint X-sliding barrier & carried crystal */}
            <circle cx="72" cy="44" r="3.4" fill="#fbbf24" />
            <circle cx="94" cy="44" r="3.4" fill="#5eead4" />
            <line x1="72" y1="40.5" x2="94" y2="40.5" stroke="#cffafe" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        )}

        {packId === 'glacier_river' && (
          <g>
            {/* Glacier peaks */}
            <path d="M0 44 L36 16 L68 38 L108 14 L152 38 L194 12 L240 42 L240 76 L0 76 Z" fill="#0f2942" />
            {/* Swirling rapids channel */}
            <path
              d="M-6 58 Q56 42 114 56 T246 52"
              fill="none"
              stroke="#0284c7"
              strokeWidth="16"
              strokeLinecap="round"
            />
            <path
              d="M8 58 Q62 45 118 57 T232 52"
              fill="none"
              stroke="#7dd3fc"
              strokeWidth="2.2"
              strokeDasharray="8 6"
              strokeLinecap="round"
            />
            {/* River boulders */}
            <ellipse cx="64" cy="59" rx="7" ry="4" fill="#334155" stroke="#94a3b8" strokeWidth="0.9" />
            <ellipse cx="176" cy="48" rx="6" ry="3.5" fill="#334155" stroke="#94a3b8" strokeWidth="0.9" />
            {/* Co-op inflatable raft + 2 paddles */}
            <g transform="translate(118, 52) rotate(-8)">
              <rect x="-15" y="-6.5" width="30" height="13" rx="6.5" fill="#facc15" stroke="#0c4a6e" strokeWidth="1.6" />
              <circle cx="-6" cy="0" r="2.6" fill="#0284c7" />
              <circle cx="6" cy="0" r="2.6" fill="#fb923c" />
              <line x1="-6" y1="-11" x2="-3" y2="11" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
              <line x1="6" y1="-11" x2="9" y2="11" stroke="#e2e8f0" strokeWidth="1.6" strokeLinecap="round" />
            </g>
          </g>
        )}

        {packId === 'lantern_peaks' && (
          <g>
            {/* Mist bands & twin mountain cliffs */}
            <path d="M0 76 L0 36 L44 26 L78 58 L156 58 L192 22 L240 34 L240 76 Z" fill="#10362f" />
            <path d="M72 48 Q120 56 168 48" fill="none" stroke="#a7f3d0" strokeWidth="2.5" opacity="0.2" />
            {/* Hanging paper lanterns */}
            <circle cx="62" cy="18" r="4.5" fill="#f59e0b" />
            <circle cx="180" cy="16" r="4.5" fill="#f59e0b" />
            <line x1="62" y1="0" x2="62" y2="14" stroke="#fde68a" strokeWidth="1" />
            <line x1="180" y1="0" x2="180" y2="12" stroke="#fde68a" strokeWidth="1" />
            {/* Gold tether rope linking two climbers */}
            <path
              d="M52 29 Q120 46 184 26"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="50" cy="27" r="4.2" fill="#34d399" stroke="#ecfdf5" strokeWidth="1" />
            <circle cx="186" cy="24" r="4.2" fill="#f59e0b" stroke="#ecfdf5" strokeWidth="1" />
          </g>
        )}

        {packId === 'frost_mine' && (
          <g>
            {/* Cavern stalactites */}
            <path d="M18 0 L24 18 L30 0 M96 0 L102 15 L108 0 M198 0 L206 20 L214 0" fill="#2e1b59" />
            {/* 3 Parallel Minecart Rails sweeping ahead */}
            <path d="M12 64 Q80 56 228 40" fill="none" stroke="#94a3b8" strokeWidth="1.6" />
            <path d="M12 50 Q96 42 228 52" fill="none" stroke="#a78bfa" strokeWidth="2.2" />
            <path d="M12 36 Q116 32 228 24" fill="none" stroke="#94a3b8" strokeWidth="1.6" />
            {/* Switch junction node & Glowing Minecart */}
            <circle cx="118" cy="44" r="4.5" fill="#0f172a" stroke="#f472b6" strokeWidth="2" />
            <rect x="64" y="38" width="22" height="12" rx="3" fill="#a855f7" stroke="#fde047" strokeWidth="1.5" />
            <circle cx="70" cy="51" r="2.5" fill="#e2e8f0" />
            <circle cx="80" cy="51" r="2.5" fill="#e2e8f0" />
            {/* Neon crystal cluster */}
            <polygon points="186,36 192,18 198,36" fill="#38bdf8" />
            <polygon points="196,38 202,24 207,38" fill="#c084fc" />
          </g>
        )}
      </svg>
    </div>
  );
}

function renderConveyorChevrons(
  x: number,
  y: number,
  width: number,
  height: number,
  dir: BlueprintConveyorDir,
) {
  const cx = x + width * 0.5;
  const cy = y + height * 0.5;
  if (dir === 'fwd' || dir === 'rev') {
    const dy = dir === 'fwd' ? -1.4 : 1.4;
    const step = Math.max(5.5, height / 3);
    const offsets = height >= 10 ? [-step * 0.65, 0, step * 0.65] : [0];
    return offsets.map((oy, idx) => (
      <path
        key={idx}
        d={`M${cx - 2.1},${cy + oy - dy} L${cx},${cy + oy + dy} L${cx + 2.1},${cy + oy - dy}`}
        fill="none"
        stroke="#ecfeff"
        strokeWidth="1.15"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    ));
  }

  const dx = dir === 'right' ? 1.6 : -1.6;
  const stepX = Math.max(6, width / 3);
  const offsetsX = width >= 14 ? [-stepX * 0.65, 0, stepX * 0.65] : [0];
  return offsetsX.map((ox, idx) => (
    <path
      key={idx}
      d={`M${cx + ox - dx},${cy - 2} L${cx + ox + dx},${cy} L${cx + ox - dx},${cy + 2}`}
      fill="none"
      stroke="#ecfeff"
      strokeWidth="1.15"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ));
}

function buildAltActionRoute(
  actionId: Exclude<CoopMapId, 'glass_carry'>,
  level: CoopLevelNumber,
) {
  const wave = (level % 2 === 0 ? 1 : -1) * (10 + level * 2.5);
  const path = `M60,57 Q${60 + wave},44 60,33 T${60 - wave * 0.5},11`;
  const midX = 60 + wave * 0.45;
  const iconPoints: Array<{ x: number; y: number }> = [
    { x: midX, y: 45 },
    { x: 60 - wave * 0.4, y: 24 },
  ];
  return { path, iconPoints, actionId };
}

/** Mini top-down blueprint SVG summarizing each playable (or comingSoon) Co-op Level. */
export function CoopLevelBlueprintArt({
  actionId,
  mapPackId,
  level,
  accentHex,
  comingSoon = false,
  locked = false,
}: CoopLevelBlueprintArtProps) {
  const uid = useId().replace(/:/g, '');
  const gridPatternId = `${uid}-grid`;
  const bgGradId = `${uid}-bg`;

  const glassModel = useMemo<BlueprintCourseModel | null>(() => {
    if (actionId !== 'glass_carry') return null;
    return projectCourseToBlueprint(getGlassCourseForStage(mapPackId, level));
  }, [actionId, level, mapPackId]);

  const theme = useMemo(() => {
    if (actionId !== 'glass_carry') return null;
    const c = getGlassCourseForStage(mapPackId, level);
    return c.theme ?? GLASS_MAP_THEMES.cabin_bridge;
  }, [actionId, level, mapPackId]);

  const altModel = useMemo(() => {
    if (actionId === 'glass_carry') return null;
    return buildAltActionRoute(actionId, level);
  }, [actionId, level]);

  const frameDimClass = comingSoon
    ? 'opacity-50'
    : locked
      ? 'opacity-75'
      : 'opacity-100';

  return (
    <div
      className={`relative mt-1.5 w-full overflow-hidden rounded-lg border border-white/10 bg-[#050d1a] transition-opacity motion-reduce:transition-none ${frameDimClass}`}
    >
      <svg
        aria-hidden="true"
        focusable="false"
        viewBox={`0 0 ${BLUEPRINT_WIDTH} ${BLUEPRINT_HEIGHT}`}
        className="block h-[3.65rem] w-full sm:h-[3.9rem]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <pattern
            id={gridPatternId}
            width="12"
            height="12"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M 12 0 L 0 0 0 12"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="0.35"
              strokeOpacity="0.16"
            />
          </pattern>
          <linearGradient id={bgGradId} x1="0" y1="1" x2="0" y2="0">
            <stop
              offset="0%"
              stopColor={theme ? theme.abyssHex : '#050b16'}
              stopOpacity="1"
            />
            <stop
              offset="100%"
              stopColor={theme ? theme.skyHex : '#0b182e'}
              stopOpacity="0.95"
            />
          </linearGradient>
        </defs>

        <rect
          width={BLUEPRINT_WIDTH}
          height={BLUEPRINT_HEIGHT}
          fill={`url(#${bgGradId})`}
        />
        <rect
          width={BLUEPRINT_WIDTH}
          height={BLUEPRINT_HEIGHT}
          fill={`url(#${gridPatternId})`}
        />

        {glassModel && theme ? (
          <g>
            {/* Glowing route spine showing S/L/twin-rail symmetry */}
            <polyline
              points={glassModel.routePolyline}
              fill="none"
              stroke={theme.lanternCoolHex}
              strokeWidth="1.25"
              strokeDasharray="2.5 2"
              strokeOpacity="0.45"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Wind Zones underneath decks */}
            {glassModel.hazards
              .filter((h) => h.kind === 'wind')
              .map((w) => {
                const cy = w.y + w.height * 0.5;
                const dir = w.dirX ?? 1;
                const xStart = w.x + 2;
                const xEnd = w.x + w.width - 2;
                return (
                  <g key={w.id} opacity="0.8">
                    <rect
                      x={w.x}
                      y={w.y}
                      width={w.width}
                      height={w.height}
                      rx="1.5"
                      fill="#38bdf8"
                      fillOpacity="0.14"
                      stroke="#38bdf8"
                      strokeWidth="0.55"
                      strokeDasharray="2 1.5"
                    />
                    <line
                      x1={xStart}
                      y1={cy}
                      x2={xEnd}
                      y2={cy}
                      stroke="#7dd3fc"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                    <path
                      d={
                        dir >= 0
                          ? `M${xEnd - 2.2},${cy - 1.5} L${xEnd},${cy} L${xEnd - 2.2},${cy + 1.5}`
                          : `M${xStart + 2.2},${cy - 1.5} L${xStart},${cy} L${xStart + 2.2},${cy + 1.5}`
                      }
                      fill="none"
                      stroke="#bae6fd"
                      strokeWidth="1.05"
                      strokeLinecap="round"
                    />
                  </g>
                );
              })}

            {/* Platforms sorted tier 0 -> 2 so elevated tiers layer on top with shadow */}
            {[...glassModel.platforms]
              .sort((a, b) => a.elevationTier - b.elevationTier)
              .map((p) => {
                const fill = p.fragile
                  ? '#7f1d1d'
                  : p.surface === 'ice'
                    ? '#0e7490'
                    : p.elevationTier === 2
                      ? '#1e3a5f'
                      : p.elevationTier === 1
                        ? '#172e4c'
                        : '#112238';
                const stroke = p.fragile
                  ? '#fb7185'
                  : p.surface === 'ice'
                    ? '#67e8f9'
                    : p.elevationTier === 2
                      ? '#fde047'
                      : p.elevationTier === 1
                        ? theme.lanternWarmHex
                        : theme.deckPrimaryHex;

                return (
                  <g key={p.id}>
                    {p.elevationTier > 0 && (
                      <rect
                        x={p.x + p.elevationTier * 1.1}
                        y={p.y + p.elevationTier * 1.2}
                        width={p.width}
                        height={p.height}
                        rx="1.5"
                        fill="#020617"
                        fillOpacity="0.65"
                      />
                    )}
                    <rect
                      x={p.x}
                      y={p.y}
                      width={p.width}
                      height={p.height}
                      rx="1.4"
                      fill={fill}
                      fillOpacity={p.fragile ? 0.72 : 0.92}
                      stroke={stroke}
                      strokeWidth={p.elevationTier > 0 ? 1.1 : 0.85}
                      strokeDasharray={p.fragile ? '2.2 1.3' : undefined}
                    />
                    {p.conveyorDir &&
                      renderConveyorChevrons(
                        p.x,
                        p.y,
                        p.width,
                        p.height,
                        p.conveyorDir,
                      )}
                  </g>
                );
              })}

            {/* Moving platforms & vertical elevators */}
            {glassModel.movers.map((m) => (
              <g key={m.id}>
                <line
                  x1={m.trackX1}
                  y1={m.trackY1}
                  x2={m.trackX2}
                  y2={m.trackY2}
                  stroke="#38bdf8"
                  strokeWidth="1.25"
                  strokeDasharray="1.6 1.4"
                />
                <rect
                  x={m.x}
                  y={m.y}
                  width={m.width}
                  height={m.height}
                  rx="1.5"
                  fill={m.axis === 'y' ? '#0ea5e9' : '#14b8a6'}
                  fillOpacity="0.88"
                  stroke="#e0f2fe"
                  strokeWidth="0.9"
                />
                {m.axis === 'y' && (
                  <path
                    d={`M${m.x + m.width * 0.5 - 1.8},${m.y + m.height * 0.65} L${m.x + m.width * 0.5},${m.y + m.height * 0.3} L${m.x + m.width * 0.5 + 1.8},${m.y + m.height * 0.65}`}
                    fill="none"
                    stroke="#ffffff"
                    strokeWidth="1.05"
                    strokeLinecap="round"
                  />
                )}
              </g>
            ))}

            {/* Discrete obstacles: walls, gates, pistons, pendulums, spinners */}
            {glassModel.hazards
              .filter((h) => h.kind !== 'wind')
              .map((h) => {
                if (h.kind === 'pendulum') {
                  return (
                    <g key={h.id}>
                      <circle
                        cx={h.x}
                        cy={h.y}
                        r="2.6"
                        fill="#fb7185"
                        fillOpacity="0.9"
                        stroke="#fef08a"
                        strokeWidth="0.8"
                      />
                    </g>
                  );
                }
                if (h.kind === 'spinner') {
                  return (
                    <g key={h.id}>
                      <line
                        x1={h.x - 3.6}
                        y1={h.y - 2.2}
                        x2={h.x + 3.6}
                        y2={h.y + 2.2}
                        stroke="#fbbf24"
                        strokeWidth="1.45"
                        strokeLinecap="round"
                      />
                      <line
                        x1={h.x - 3.6}
                        y1={h.y + 2.2}
                        x2={h.x + 3.6}
                        y2={h.y - 2.2}
                        stroke="#fbbf24"
                        strokeWidth="1.45"
                        strokeLinecap="round"
                      />
                      <circle cx={h.x} cy={h.y} r="1.4" fill="#f43f5e" />
                    </g>
                  );
                }
                if (h.kind === 'tiltGate') {
                  return (
                    <line
                      key={h.id}
                      x1={h.x}
                      y1={h.y + h.height}
                      x2={h.x + h.width}
                      y2={h.y}
                      stroke="#f472b6"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  );
                }
                const barColor =
                  h.kind === 'slidingX'
                    ? '#fde047'
                    : h.kind === 'pistonY'
                      ? '#f43f5e'
                      : h.kind === 'lowGap'
                        ? '#38bdf8'
                        : '#fb923c';
                return (
                  <rect
                    key={h.id}
                    x={h.x}
                    y={h.y}
                    width={h.width}
                    height={h.height}
                    rx="0.7"
                    fill={barColor}
                    fillOpacity="0.95"
                  />
                );
              })}

            {/* Top Finish Ribbon */}
            <line
              x1={glassModel.finishLine.x1}
              y1={glassModel.finishLine.y}
              x2={glassModel.finishLine.x2}
              y2={glassModel.finishLine.y}
              stroke="#4ade80"
              strokeWidth="2.1"
              strokeDasharray="2.4 1.6"
              strokeLinecap="round"
            />
            <polygon
              points={`60,${glassModel.finishLine.y - 3.5} 62.6,${glassModel.finishLine.y} 60,${glassModel.finishLine.y + 3.5} 57.4,${glassModel.finishLine.y}`}
              fill="#fde047"
              stroke="#052e16"
              strokeWidth="0.6"
            />

            {/* Bottom Start Anchors: P1 + Crystal Glass Pane + P2 */}
            <line
              x1={glassModel.p1Start.x}
              y1={glassModel.p1Start.y}
              x2={glassModel.p2Start.x}
              y2={glassModel.p2Start.y}
              stroke="#67e8f9"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle
              cx={glassModel.p1Start.x}
              cy={glassModel.p1Start.y}
              r="2.4"
              fill="#fbbf24"
              stroke="#0f172a"
              strokeWidth="0.8"
            />
            <circle
              cx={glassModel.p2Start.x}
              cy={glassModel.p2Start.y}
              r="2.4"
              fill="#38bdf8"
              stroke="#0f172a"
              strokeWidth="0.8"
            />
          </g>
        ) : altModel ? (
          <g>
            {/* Stylized schematic route for Raft, Rope, and Minecart */}
            <path
              d={altModel.path}
              fill="none"
              stroke={accentHex}
              strokeWidth={actionId === 'minecart_rails' ? 4 : 5}
              strokeLinecap="round"
              strokeOpacity="0.28"
            />
            <path
              d={altModel.path}
              fill="none"
              stroke={accentHex}
              strokeWidth="1.6"
              strokeDasharray={comingSoon ? '3 2.5' : undefined}
              strokeLinecap="round"
            />
            {actionId === 'minecart_rails' && (
              <>
                <path
                  d="M28,58 Q60,34 86,10"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeOpacity="0.5"
                />
                <path
                  d="M92,58 Q60,34 34,10"
                  fill="none"
                  stroke="#94a3b8"
                  strokeWidth="1"
                  strokeOpacity="0.5"
                />
              </>
            )}
            {altModel.iconPoints.map((pt, idx) => (
              <circle
                key={idx}
                cx={pt.x}
                cy={pt.y}
                r={actionId === 'rope_tether' ? 2.8 : 2.3}
                fill={actionId === 'raft_rapids' ? '#0ea5e9' : '#fbbf24'}
                stroke="#0f172a"
                strokeWidth="0.8"
              />
            ))}
            <line
              x1="46"
              y1="11"
              x2="74"
              y2="11"
              stroke="#4ade80"
              strokeWidth="2"
              strokeDasharray="2.2 1.6"
              strokeLinecap="round"
            />
            <circle cx="52" cy="57" r="2.4" fill="#fbbf24" />
            <circle cx="68" cy="57" r="2.4" fill="#38bdf8" />
            <line
              x1="52"
              y1="57"
              x2="68"
              y2="57"
              stroke={accentHex}
              strokeWidth="1.6"
            />
          </g>
        ) : null}
      </svg>
    </div>
  );
}
