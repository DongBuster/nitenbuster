import type {
  Aabb3,
  BarrierDef,
  CheckpointDef,
  CourseDef,
  FragilePlatformConfig,
  GlassMapTheme,
  MovingPlatformDef,
  PendulumDef,
  PlatformDef,
  SpinnerDef,
  SurfaceKind,
  WindZoneDef,
} from './types.ts';

function box(
  minX: number,
  maxX: number,
  minY: number,
  maxY: number,
  minZ: number,
  maxZ: number,
): Aabb3 {
  return { minX, maxX, minY, maxY, minZ, maxZ };
}

interface DeckOpts {
  minX?: number;
  maxX?: number;
  topY?: number;
  thickness?: number;
  surface?: SurfaceKind;
  conveyorVx?: number;
  conveyorVz?: number;
  fragile?: FragilePlatformConfig;
}

function deck(
  id: string,
  minZ: number,
  maxZ: number,
  opts: DeckOpts = {},
): PlatformDef {
  const minX = opts.minX ?? -4.6;
  const maxX = opts.maxX ?? 4.6;
  const topY = opts.topY ?? 0;
  const thickness = opts.thickness ?? 0.6;
  return {
    id,
    surface: opts.surface ?? 'wood',
    box: box(minX, maxX, topY - thickness, topY, minZ, maxZ),
    ...(opts.conveyorVx !== undefined ? { conveyorVx: opts.conveyorVx } : {}),
    ...(opts.conveyorVz !== undefined ? { conveyorVz: opts.conveyorVz } : {}),
    ...(opts.fragile !== undefined ? { fragile: opts.fragile } : {}),
  };
}

function rectDeck(
  id: string,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  opts: Omit<DeckOpts, 'minX' | 'maxX'> = {},
): PlatformDef {
  return deck(id, minZ, maxZ, { ...opts, minX, maxX });
}

interface TwinRailOpts {
  centerX?: number;
  railHalfWidth?: number;
  gapHalfWidth?: number;
  topY?: number;
  surfaceLeft?: SurfaceKind;
  surfaceRight?: SurfaceKind;
  conveyorVzLeft?: number;
  conveyorVzRight?: number;
  fragileLeft?: FragilePlatformConfig;
  fragileRight?: FragilePlatformConfig;
}

function twinRails(
  idPrefix: string,
  minZ: number,
  maxZ: number,
  opts: TwinRailOpts = {},
): readonly PlatformDef[] {
  const cx = opts.centerX ?? 0;
  const gapHalf = opts.gapHalfWidth ?? 0.9;
  const railW = (opts.railHalfWidth ?? 1.2) * 2;
  const topY = opts.topY ?? 0;
  return [
    rectDeck(`${idPrefix}-left`, cx - gapHalf - railW, cx - gapHalf, minZ, maxZ, {
      topY,
      surface: opts.surfaceLeft ?? 'wood',
      conveyorVz: opts.conveyorVzLeft,
      fragile: opts.fragileLeft,
    }),
    rectDeck(`${idPrefix}-right`, cx + gapHalf, cx + gapHalf + railW, minZ, maxZ, {
      topY,
      surface: opts.surfaceRight ?? 'wood',
      conveyorVz: opts.conveyorVzRight,
      fragile: opts.fragileRight,
    }),
  ];
}

function lowGap(
  id: string,
  z: number,
  baseY: number = 0,
  opts: {
    minX?: number;
    maxX?: number;
    depth?: number;
    moveAxis?: 'x' | 'y' | 'z';
    moveAmplitude?: number;
    moveSpeed?: number;
    movePhase?: number;
  } = {},
): BarrierDef {
  const depth = opts.depth ?? 0.6;
  return {
    id,
    kind: 'lowGap',
    box: box(
      opts.minX ?? -4.6,
      opts.maxX ?? 4.6,
      baseY + 0.95,
      baseY + 2.6,
      z,
      z + depth,
    ),
    damage: 1,
    blocksPlayers: false,
    ...(opts.moveAxis !== undefined ? { moveAxis: opts.moveAxis } : {}),
    ...(opts.moveAmplitude !== undefined ? { moveAmplitude: opts.moveAmplitude } : {}),
    ...(opts.moveSpeed !== undefined ? { moveSpeed: opts.moveSpeed } : {}),
    ...(opts.movePhase !== undefined ? { movePhase: opts.movePhase } : {}),
  };
}

function sideLowGap(
  id: string,
  x: number,
  minZ: number,
  maxZ: number,
  baseY: number = 0,
  thicknessX: number = 0.65,
): BarrierDef {
  return {
    id,
    kind: 'lowGap',
    box: box(x, x + thicknessX, baseY + 0.95, baseY + 2.6, minZ, maxZ),
    damage: 1,
    blocksPlayers: false,
  };
}

function highWall(
  id: string,
  z: number,
  opts: {
    centerX?: number;
    halfWidth?: number;
    baseY?: number;
    depth?: number;
    moveAxis?: 'x' | 'y' | 'z';
    moveAmplitude?: number;
    moveSpeed?: number;
    movePhase?: number;
  } = {},
): BarrierDef {
  const cx = opts.centerX ?? 0;
  const halfW = opts.halfWidth ?? 1.1;
  const baseY = opts.baseY ?? 0;
  const depth = opts.depth ?? 0.6;
  return {
    id,
    kind: 'highWall',
    box: box(cx - halfW, cx + halfW, baseY, baseY + 1.25, z, z + depth),
    damage: 1,
    blocksPlayers: true,
    ...(opts.moveAxis !== undefined ? { moveAxis: opts.moveAxis } : {}),
    ...(opts.moveAmplitude !== undefined ? { moveAmplitude: opts.moveAmplitude } : {}),
    ...(opts.moveSpeed !== undefined ? { moveSpeed: opts.moveSpeed } : {}),
    ...(opts.movePhase !== undefined ? { movePhase: opts.movePhase } : {}),
  };
}

function sideHighWall(
  id: string,
  x: number,
  minZ: number,
  maxZ: number,
  baseY: number = 0,
  thicknessX: number = 0.65,
): BarrierDef {
  return {
    id,
    kind: 'highWall',
    box: box(x, x + thicknessX, baseY, baseY + 1.22, minZ, maxZ),
    damage: 1,
    blocksPlayers: true,
  };
}

function slidingGateX(
  id: string,
  z: number,
  centerX: number,
  halfWidth: number,
  moveAmplitude: number,
  moveSpeed: number,
  movePhase: number = 0,
  baseY: number = 0,
): BarrierDef {
  return {
    id,
    kind: 'wall',
    box: box(centerX - halfWidth, centerX + halfWidth, baseY, baseY + 2.2, z, z + 0.7),
    damage: 1,
    blocksPlayers: true,
    moveAxis: 'x',
    moveAmplitude,
    moveSpeed,
    movePhase,
  };
}

function narrowGate(
  idPrefix: string,
  z: number,
  gapWidth: number,
  halfDeckWidth: number = 4.6,
  baseY: number = 0,
  centerX: number = 0,
): readonly BarrierDef[] {
  const halfGap = gapWidth * 0.5;
  return [
    {
      id: `${idPrefix}-left`,
      kind: 'wall',
      box: box(
        centerX - halfDeckWidth,
        centerX - halfGap,
        baseY,
        baseY + 2.6,
        z,
        z + 1.0,
      ),
      damage: 1,
      blocksPlayers: true,
    },
    {
      id: `${idPrefix}-right`,
      kind: 'wall',
      box: box(
        centerX + halfGap,
        centerX + halfDeckWidth,
        baseY,
        baseY + 2.6,
        z,
        z + 1.0,
      ),
      damage: 1,
      blocksPlayers: true,
    },
  ];
}

function pillar(
  id: string,
  minX: number,
  maxX: number,
  z: number,
  baseY: number = 0,
): BarrierDef {
  return {
    id,
    kind: 'pillar',
    box: box(minX, maxX, baseY, baseY + 2.0, z, z + 0.7),
    damage: 1,
    blocksPlayers: true,
  };
}

function tiltGate(
  idPrefix: string,
  z: number,
  flipped: boolean = false,
  centerX: number = 0,
  baseY: number = 0,
): readonly BarrierDef[] {
  const lowMinX = flipped ? centerX - 4.6 : centerX + 0.9;
  const lowMaxX = flipped ? centerX - 0.9 : centerX + 4.6;
  const highMinX = flipped ? centerX + 0.9 : centerX - 4.6;
  const highMaxX = flipped ? centerX + 4.6 : centerX - 0.9;

  return [
    {
      id: `${idPrefix}-low`,
      kind: 'lowGap',
      box: box(lowMinX, lowMaxX, baseY + 0.95, baseY + 2.6, z, z + 0.6),
      damage: 1,
      blocksPlayers: false,
    },
    {
      id: `${idPrefix}-high`,
      kind: 'highWall',
      box: box(highMinX, highMaxX, baseY, baseY + 1.25, z, z + 0.6),
      damage: 1,
      blocksPlayers: false,
    },
  ];
}

function candyPiston(
  id: string,
  z: number,
  moveSpeed: number,
  movePhase: number = 0,
  moveAmplitude: number = 0.75,
  centerX: number = 0,
  halfWidth: number = 4.6,
  baseY: number = 0,
): BarrierDef {
  return {
    id,
    kind: 'lowGap',
    box: box(
      centerX - halfWidth,
      centerX + halfWidth,
      baseY + 1.45,
      baseY + 3.05,
      z,
      z + 0.8,
    ),
    damage: 1,
    blocksPlayers: false,
    moveAxis: 'y',
    moveAmplitude,
    moveSpeed,
    movePhase,
  };
}

function verticalElevator(
  id: string,
  minZ: number,
  maxZ: number,
  fromY: number,
  toY: number,
  speed: number,
  phase: number = 0,
  minX: number = -4.2,
  maxX: number = 4.2,
): MovingPlatformDef {
  const midY = (fromY + toY) * 0.5;
  const amplitude = Math.abs(toY - fromY) * 0.5;
  return {
    id,
    surface: 'wood',
    baseBox: box(minX, maxX, midY - 0.6, midY, minZ, maxZ),
    axis: 'y',
    amplitude,
    speed,
    phase,
  };
}

function horizontalMover(
  id: string,
  minZ: number,
  maxZ: number,
  amplitude: number,
  speed: number,
  phase: number = 0,
  topY: number = 0,
  centerX: number = 0,
  halfWidth: number = 3.2,
): MovingPlatformDef {
  return {
    id,
    surface: 'wood',
    baseBox: box(
      centerX - halfWidth,
      centerX + halfWidth,
      topY - 0.6,
      topY,
      minZ,
      maxZ,
    ),
    axis: 'x',
    amplitude,
    speed,
    phase,
  };
}

function longitudinalFerry(
  id: string,
  minX: number,
  maxX: number,
  baseMinZ: number,
  baseMaxZ: number,
  amplitude: number,
  speed: number,
  phase: number = 0,
  topY: number = 0,
): MovingPlatformDef {
  return {
    id,
    surface: 'wood',
    baseBox: box(minX, maxX, topY - 0.6, topY, baseMinZ, baseMaxZ),
    axis: 'z',
    amplitude,
    speed,
    phase,
  };
}

function windZone(
  id: string,
  minZ: number,
  maxZ: number,
  forceX: number,
  phaseOffsetSec: number = 0,
  baseY: number = 0,
  minX: number = -4.2,
  maxX: number = 4.2,
): WindZoneDef {
  return {
    id,
    box: box(minX, maxX, baseY, baseY + 3.0, minZ, maxZ),
    forceX,
    periodSec: 5.5,
    warnDurationSec: 1.5,
    activeDurationSec: 2.2,
    phaseOffsetSec,
  };
}

function pendulum(
  id: string,
  pivotZ: number,
  speed: number,
  phase: number = 0,
  baseY: number = 0,
  pivotX: number = 0,
): PendulumDef {
  return {
    id,
    pivotX,
    pivotY: baseY + 5.4,
    pivotZ,
    armLength: 4.1,
    maxAngleRad: 0.78,
    speed,
    phase,
    bobRadius: 0.62,
    damage: 2,
  };
}

function spinner(
  id: string,
  centerZ: number,
  angularSpeed: number,
  opts: {
    centerX?: number;
    centerY?: number;
    halfLength?: number;
    halfHeight?: number;
    phase?: number;
  } = {},
): SpinnerDef {
  return {
    id,
    centerX: opts.centerX ?? 0,
    centerY: opts.centerY ?? 0.65,
    centerZ,
    halfLength: opts.halfLength ?? 3.2,
    halfHeight: opts.halfHeight ?? 0.28,
    halfThickness: 0.22,
    angularSpeed,
    phase: opts.phase ?? 0,
    damage: 2,
  };
}

interface StageSpec {
  readonly name: string;
  readonly startZ: number;
  readonly endZ: number;
  readonly spawnY?: number;
  readonly centerX?: number;
}

function buildStagesAndCheckpoints(specs: readonly StageSpec[]): {
  stages: CourseDef['stages'];
  checkpoints: readonly CheckpointDef[];
} {
  const stages = specs.map((s, idx) => ({
    number: idx + 1,
    name: s.name,
    startZ: s.startZ,
    endZ: s.endZ,
  }));
  const checkpoints: CheckpointDef[] = specs.map((s, idx) => {
    const spawnY = s.spawnY ?? 0;
    const cx = s.centerX ?? 0;
    const spawnZ = s.startZ === 0 ? 1.5 : s.startZ + 0.8;
    return {
      index: idx,
      stageNumber: idx + 1,
      stageName: s.name,
      triggerZ: s.startZ,
      p1Spawn: { x: cx - 1.6, y: spawnY, z: spawnZ },
      p2Spawn: { x: cx + 1.6, y: spawnY, z: spawnZ },
    };
  });
  return { stages, checkpoints };
}

/** 15 unique atmospheric color palettes across the 3 Glass Carry map packs (5 per pack). */
export const GLASS_LEVEL_THEMES: Readonly<Record<string, GlassMapTheme>> = {
  // --- MAP PACK 1: CABIN BRIDGE (Snowy Pine & Timber) ---
  'cabin_bridge:1': {
    id: 'cabin_1',
    biome: 'cabin_bridge',
    skyHex: '#172b45',
    fogHex: '#1f3758',
    abyssHex: '#0d192b',
    deckPrimaryHex: '#935c38',
    deckStripeHex: '#7a492a',
    curbHex: '#5c361e',
    hazardPrimaryHex: '#facc15',
    hazardStripeHex: '#1e293b',
    lanternCoolHex: '#38bdf8',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#dbeafe',
    sunLightHex: '#fff5dc',
  },
  'cabin_bridge:2': {
    id: 'cabin_2',
    biome: 'cabin_bridge',
    skyHex: '#1c446e',
    fogHex: '#255585',
    abyssHex: '#0d2642',
    deckPrimaryHex: '#7c5338',
    deckStripeHex: '#60402b',
    curbHex: '#432d20',
    hazardPrimaryHex: '#38bdf8',
    hazardStripeHex: '#0f172a',
    lanternCoolHex: '#67e8f9',
    lanternWarmHex: '#fef08a',
    ambientLightHex: '#e0f2fe',
    sunLightHex: '#ffffff',
  },
  'cabin_bridge:3': {
    id: 'cabin_3',
    biome: 'cabin_bridge',
    skyHex: '#3b203f',
    fogHex: '#52294a',
    abyssHex: '#1e1026',
    deckPrimaryHex: '#a15a34',
    deckStripeHex: '#824322',
    curbHex: '#4f2714',
    hazardPrimaryHex: '#fb923c',
    hazardStripeHex: '#27121e',
    lanternCoolHex: '#fdba74',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#fed7aa',
    sunLightHex: '#ffedd5',
  },
  'cabin_bridge:4': {
    id: 'cabin_4',
    biome: 'cabin_bridge',
    skyHex: '#09111f',
    fogHex: '#0f1b2e',
    abyssHex: '#050a14',
    deckPrimaryHex: '#6f4225',
    deckStripeHex: '#54301a',
    curbHex: '#3a2010',
    hazardPrimaryHex: '#fbbf24',
    hazardStripeHex: '#111827',
    lanternCoolHex: '#fb923c',
    lanternWarmHex: '#fef08a',
    ambientLightHex: '#93c5fd',
    sunLightHex: '#fed7aa',
  },
  'cabin_bridge:5': {
    id: 'cabin_5',
    biome: 'cabin_bridge',
    skyHex: '#071d24',
    fogHex: '#0d3138',
    abyssHex: '#041117',
    deckPrimaryHex: '#5c4132',
    deckStripeHex: '#422e23',
    curbHex: '#2b1e17',
    hazardPrimaryHex: '#2dd4bf',
    hazardStripeHex: '#0f172a',
    lanternCoolHex: '#34d399',
    lanternWarmHex: '#67e8f9',
    ambientLightHex: '#a7f3d0',
    sunLightHex: '#cffafe',
  },

  // --- MAP PACK 2: SKY SCAFFOLD (Steel, Cranes & High-Altitude) ---
  'sky_scaffold:1': {
    id: 'sky_1',
    biome: 'sky_scaffold',
    skyHex: '#1a2d42',
    fogHex: '#243c54',
    abyssHex: '#0f1b2b',
    deckPrimaryHex: '#c2650c',
    deckStripeHex: '#64748b',
    curbHex: '#1e293b',
    hazardPrimaryHex: '#fbbf24',
    hazardStripeHex: '#111827',
    lanternCoolHex: '#38bdf8',
    lanternWarmHex: '#fb923c',
    ambientLightHex: '#e0f2fe',
    sunLightHex: '#fff7ed',
  },
  'sky_scaffold:2': {
    id: 'sky_2',
    biome: 'sky_scaffold',
    skyHex: '#3f1926',
    fogHex: '#572230',
    abyssHex: '#210c14',
    deckPrimaryHex: '#b45309',
    deckStripeHex: '#475569',
    curbHex: '#1c1917',
    hazardPrimaryHex: '#f97316',
    hazardStripeHex: '#18181b',
    lanternCoolHex: '#fda4af',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#fecdd3',
    sunLightHex: '#fed7aa',
  },
  'sky_scaffold:3': {
    id: 'sky_3',
    biome: 'sky_scaffold',
    skyHex: '#0a0f1d',
    fogHex: '#11182b',
    abyssHex: '#050811',
    deckPrimaryHex: '#9a3412',
    deckStripeHex: '#334155',
    curbHex: '#0f172a',
    hazardPrimaryHex: '#fde047',
    hazardStripeHex: '#111827',
    lanternCoolHex: '#60a5fa',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#cbd5e1',
    sunLightHex: '#fef08a',
  },
  'sky_scaffold:4': {
    id: 'sky_4',
    biome: 'sky_scaffold',
    skyHex: '#263242',
    fogHex: '#364659',
    abyssHex: '#161e29',
    deckPrimaryHex: '#d97706',
    deckStripeHex: '#52525b',
    curbHex: '#27272a',
    hazardPrimaryHex: '#fbbf24',
    hazardStripeHex: '#18181b',
    lanternCoolHex: '#7dd3fc',
    lanternWarmHex: '#fb923c',
    ambientLightHex: '#e2e8f0',
    sunLightHex: '#ffffff',
  },
  'sky_scaffold:5': {
    id: 'sky_5',
    biome: 'sky_scaffold',
    skyHex: '#1c1136',
    fogHex: '#2a184f',
    abyssHex: '#0e081f',
    deckPrimaryHex: '#ca8a04',
    deckStripeHex: '#4338ca',
    curbHex: '#1e1b4b',
    hazardPrimaryHex: '#fb923c',
    hazardStripeHex: '#111827',
    lanternCoolHex: '#a78bfa',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#ddd6fe',
    sunLightHex: '#ffedd5',
  },

  // --- MAP PACK 3: CANDY FACTORY (Conveyors, Pistons & Neon Sugar) ---
  'candy_factory:1': {
    id: 'candy_1',
    biome: 'candy_factory',
    skyHex: '#381938',
    fogHex: '#4f234c',
    abyssHex: '#210c21',
    deckPrimaryHex: '#f472b6',
    deckStripeHex: '#fbcfe8',
    curbHex: '#9d174d',
    hazardPrimaryHex: '#5eead4',
    hazardStripeHex: '#831843',
    lanternCoolHex: '#5eead4',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#fce7f3',
    sunLightHex: '#fef3c7',
  },
  'candy_factory:2': {
    id: 'candy_2',
    biome: 'candy_factory',
    skyHex: '#0f303b',
    fogHex: '#164552',
    abyssHex: '#081b24',
    deckPrimaryHex: '#2dd4bf',
    deckStripeHex: '#cffafe',
    curbHex: '#0f766e',
    hazardPrimaryHex: '#f472b6',
    hazardStripeHex: '#134e4a',
    lanternCoolHex: '#67e8f9',
    lanternWarmHex: '#f9a8d4',
    ambientLightHex: '#ccfbf1',
    sunLightHex: '#ecfeff',
  },
  'candy_factory:3': {
    id: 'candy_3',
    biome: 'candy_factory',
    skyHex: '#24120c',
    fogHex: '#381c13',
    abyssHex: '#140905',
    deckPrimaryHex: '#b45309',
    deckStripeHex: '#78350f',
    curbHex: '#451a03',
    hazardPrimaryHex: '#fbbf24',
    hazardStripeHex: '#3f1708',
    lanternCoolHex: '#fdba74',
    lanternWarmHex: '#fef08a',
    ambientLightHex: '#fed7aa',
    sunLightHex: '#fef3c7',
  },
  'candy_factory:4': {
    id: 'candy_4',
    biome: 'candy_factory',
    skyHex: '#190c38',
    fogHex: '#261452',
    abyssHex: '#0d0621',
    deckPrimaryHex: '#a855f7',
    deckStripeHex: '#e9d5ff',
    curbHex: '#6b21a8',
    hazardPrimaryHex: '#22d3ee',
    hazardStripeHex: '#4c1d95',
    lanternCoolHex: '#22d3ee',
    lanternWarmHex: '#f472b6',
    ambientLightHex: '#ede9fe',
    sunLightHex: '#fae8ff',
  },
  'candy_factory:5': {
    id: 'candy_5',
    biome: 'candy_factory',
    skyHex: '#231144',
    fogHex: '#341a63',
    abyssHex: '#110726',
    deckPrimaryHex: '#ec4899',
    deckStripeHex: '#a7f3d0',
    curbHex: '#701a75',
    hazardPrimaryHex: '#fde047',
    hazardStripeHex: '#831843',
    lanternCoolHex: '#5eead4',
    lanternWarmHex: '#fde047',
    ambientLightHex: '#fae8ff',
    sunLightHex: '#fef9c3',
  },
};

/** Legacy map-pack alias themes kept for backwards compatibility (`EventGlassAdapter`, tests). */
export const GLASS_MAP_THEMES: Readonly<
  Record<'cabin_bridge' | 'sky_scaffold' | 'candy_factory', GlassMapTheme>
> = {
  cabin_bridge: {
    ...GLASS_LEVEL_THEMES['cabin_bridge:1'],
    id: 'cabin_bridge',
    biome: 'cabin_bridge',
    deckPrimaryHex: '#8c5633',
  },
  sky_scaffold: {
    ...GLASS_LEVEL_THEMES['sky_scaffold:1'],
    id: 'sky_scaffold',
    biome: 'sky_scaffold',
    deckPrimaryHex: '#b45309',
  },
  candy_factory: {
    ...GLASS_LEVEL_THEMES['candy_factory:1'],
    id: 'candy_factory',
    biome: 'candy_factory',
    deckPrimaryHex: '#f472b6',
  },
};

function makeCourse(
  theme: GlassMapTheme,
  finishZ: number,
  stageSpecs: readonly StageSpec[],
  obstacles: {
    platforms: readonly PlatformDef[];
    movingPlatforms?: readonly MovingPlatformDef[];
    barriers?: readonly BarrierDef[];
    windZones?: readonly WindZoneDef[];
    pendulums?: readonly PendulumDef[];
    spinners?: readonly SpinnerDef[];
  },
): CourseDef {
  const { stages, checkpoints } = buildStagesAndCheckpoints(stageSpecs);
  return {
    finishZ,
    theme,
    stages,
    checkpoints,
    platforms: obstacles.platforms,
    movingPlatforms: obstacles.movingPlatforms ?? [],
    barriers: obstacles.barriers ?? [],
    windZones: obstacles.windZones ?? [],
    pendulums: obstacles.pendulums ?? [],
    spinners: obstacles.spinners ?? [],
  };
}

// =====================================================================
// MAP 1: CẦU GỖ CABIN TUYẾT — 5 Signature Courses
// =====================================================================

// Cabin 1: Sương Sớm Cổng Gỗ — Straight intro deck + slight jog to finish
const CABIN_1 = makeCourse(
  GLASS_LEVEL_THEMES['cabin_bridge:1'],
  68,
  [
    { name: 'Cổng Gỗ Sương Sớm', startZ: 0, endZ: 34, centerX: 0 },
    { name: 'Nhịp Cầu Về Đích', startZ: 34, endZ: 68, centerX: 0 },
  ],
  {
    platforms: [
      deck('c1-s1-wood', -1.5, 39.0),
      rectDeck('c1-s2-wide', -5.2, 5.2, 39.0, 72.0),
    ],
    barriers: [
      lowGap('c1-low-1', 9.0),
      highWall('c1-high-1', 17.5),
      ...narrowGate('c1-gate-1', 26.5, 2.6),
      lowGap('c1-low-2', 44.0, 0, { minX: -5.2, maxX: 5.2 }),
    ],
    pendulums: [pendulum('c1-pend-1', 55.5, 1.35, 0)],
  },
);

// Cabin 2: Hẻm Vực Hai Cầu — Iconic Twin-Rail Parallel Bridges separated by 1.8m abyss + ice rails
const CABIN_2 = makeCourse(
  GLASS_LEVEL_THEMES['cabin_bridge:2'],
  92,
  [
    { name: 'Lên Cầu Đôi Vực Sâu', startZ: 0, endZ: 30, centerX: 0 },
    { name: 'Đường Ray Băng Tách Đôi', startZ: 30, endZ: 62, centerX: 0 },
    { name: 'Gió Đông Hội Tụ', startZ: 62, endZ: 92, centerX: 0 },
  ],
  {
    platforms: [
      deck('c2-entry', -1.5, 9.0),
      ...twinRails('c2-twin-wood', 9.0, 31.0, {
        surfaceLeft: 'wood',
        surfaceRight: 'wood',
      }),
      deck('c2-mid-hub', 31.0, 36.0),
      ...twinRails('c2-twin-ice', 36.0, 61.0, {
        surfaceLeft: 'ice',
        surfaceRight: 'ice',
      }),
      deck('c2-finish-wood', 61.0, 96.0),
    ],
    barriers: [
      lowGap('c2-twin-low-1', 16.5),
      highWall('c2-twin-high-l', 24.5, { centerX: -2.1, halfWidth: 0.9 }),
      highWall('c2-twin-high-r', 24.5, { centerX: 2.1, halfWidth: 0.9 }),
      pillar('c2-ice-pil-l', -3.3, -2.6, 44.0),
      pillar('c2-ice-pil-r', 2.6, 3.3, 52.5),
      lowGap('c2-end-low', 71.0),
      ...narrowGate('c2-end-gate', 81.0, 2.3),
    ],
    windZones: [
      windZone('c2-wind-1', 39.0, 58.0, 7.8, 0),
      windZone('c2-wind-2', 66.0, 77.0, -8.5, 2.4),
    ],
  },
);

// Cabin 3: Khúc Cua Rừng Thông — Sunset Wide S-Curve (x: 0 -> +7.0 -> -7.0 -> 0)
const CABIN_3 = makeCourse(
  GLASS_LEVEL_THEMES['cabin_bridge:3'],
  112,
  [
    { name: 'Nhánh Rẽ Hoàng Hôn', startZ: 0, endZ: 38, centerX: 0 },
    { name: 'Cầu Ngang Sườn Núi', startZ: 38, endZ: 76, centerX: 7.0 },
    { name: 'Vòng S Về Đích', startZ: 76, endZ: 112, centerX: -7.0 },
  ],
  {
    platforms: [
      rectDeck('c3-start', -4.6, 4.6, -1.5, 24.0),
      // Turn +90 deg East out to centerX = +7.0
      rectDeck('c3-east-arm', -4.0, 11.2, 24.0, 31.0),
      rectDeck('c3-east-run', 2.6, 11.4, 31.0, 56.0),
      // Sweep all the way West across horizontal ferry to centerX = -7.0
      rectDeck('c3-west-dock', -11.4, 1.5, 57.1, 64.0),
      rectDeck('c3-west-run', -11.4, -2.6, 64.0, 88.0),
      // Rejoin back to center track for finish
      rectDeck('c3-return-arm', -11.4, 4.8, 88.0, 95.0),
      rectDeck('c3-finish', -4.8, 4.8, 95.0, 116.0),
    ],
    movingPlatforms: [
      horizontalMover('c3-ferry-mid', 50.0, 56.0, 2.0, 0.95, 0, 0, 2.5, 3.0),
    ],
    barriers: [
      lowGap('c3-s1-low', 12.0),
      sideHighWall('c3-east-wall', 3.5, 24.2, 30.8, 0),
      lowGap('c3-east-low', 44.5, 0, { minX: 2.6, maxX: 11.4 }),
      highWall('c3-west-high', 71.0, { centerX: -7.0, halfWidth: 1.2 }),
      sideLowGap('c3-return-low', -3.0, 88.2, 94.8, 0),
    ],
    pendulums: [
      pendulum('c3-pend-east', 49.0, 1.65, 0, 0, 7.0),
      pendulum('c3-pend-west', 81.5, 1.65, Math.PI, 0, -7.0),
      pendulum('c3-pend-fin', 103.5, 1.75, Math.PI * 0.5, 0, 0),
    ],
  },
);

// Cabin 4: Cầu Treo Đêm Lồng Đèn — Multi-tier climb (0 -> +1.8 -> +3.4) + Longitudinal axis:'z' Ferry Ride under low beams
const CABIN_4 = makeCourse(
  GLASS_LEVEL_THEMES['cabin_bridge:4'],
  132,
  [
    { name: 'Thang Lên Cầu Treo', startZ: 0, endZ: 32, spawnY: 0 },
    { name: 'Cầu Đêm Lồng Đèn', startZ: 32, endZ: 64, spawnY: 1.8 },
    { name: 'Phà Gỗ Trên Vực', startZ: 64, endZ: 98, spawnY: 3.4 },
    { name: 'Hạ Tầng Đích Sáng', startZ: 98, endZ: 132, spawnY: 0 },
  ],
  {
    platforms: [
      deck('c4-s1-low', -1.5, 23.0),
      deck('c4-s2-high', 30.8, 53.5, { topY: 1.8 }),
      deck('c4-s3-high-dock', 61.3, 66.5, { topY: 3.4 }),
      // Drop-down step from y=3.4 -> y=1.7 -> y=0
      deck('c4-drop-mid', 91.2, 97.0, { topY: 1.7 }),
      deck('c4-s4-low', 97.8, 136.0, { minX: -4.8, maxX: 4.8 }),
    ],
    movingPlatforms: [
      verticalElevator('c4-elev-1', 23.8, 30.0, 0, 1.8, 1.25),
      verticalElevator('c4-elev-2', 54.3, 60.5, 1.8, 3.4, 1.25, Math.PI * 0.5),
      // Longitudinal Z ferry gliding between z=67.6..90.1 at topY=3.4!
      longitudinalFerry('c4-z-ferry', -4.0, 4.0, 74.5, 83.2, 6.9, 0.72, -Math.PI * 0.5, 3.4),
    ],
    barriers: [
      highWall('c4-s1-high', 11.0),
      ...narrowGate('c4-s2-gate', 39.0, 2.3, 4.6, 1.8),
      highWall('c4-s2-high', 48.0, { baseY: 1.8 }),
      // Overhead beam positioned above the Z-ferry midpoint so both players crouch mid-cruise
      lowGap('c4-ferry-duck', 78.5, 3.4, { minX: -4.4, maxX: 4.4 }),
      lowGap('c4-s4-low-1', 109.0),
      ...narrowGate('c4-s4-gate', 120.0, 2.2),
    ],
    windZones: [
      windZone('c4-wind-high', 40.0, 51.0, 8.8, 0, 1.8),
    ],
    spinners: [
      spinner('c4-spin-low', 114.5, 1.15, { centerY: 0.65 }),
    ],
  },
);

// Cabin 5: Đỉnh Bão Tuyết Cực Quang — 5-Act Aurora Finale
const CABIN_5 = makeCourse(
  GLASS_LEVEL_THEMES['cabin_bridge:5'],
  152,
  [
    { name: 'Hẻm Vực Cực Quang', startZ: 0, endZ: 30, centerX: 0 },
    { name: 'Cầu Ngang Bão Đông', startZ: 30, endZ: 60, centerX: 6.8 },
    { name: 'Tháp Búa Trên Không', startZ: 60, endZ: 92, spawnY: 1.8, centerX: 6.8 },
    { name: 'Sàn Băng Cực Quang', startZ: 92, endZ: 126, spawnY: 1.8, centerX: 0 },
    { name: 'Đỉnh Bão Về Đích', startZ: 126, endZ: 152, spawnY: 0, centerX: 0 },
  ],
  {
    platforms: [
      deck('c5-start', -1.5, 8.0),
      ...twinRails('c5-twin-abyss', 8.0, 25.0),
      // Dog-leg right turn to x = +6.8
      rectDeck('c5-turn-east', -3.6, 10.8, 25.0, 32.5),
      rectDeck('c5-east-lower', 2.4, 11.2, 32.5, 52.0),
      rectDeck('c5-east-upper', 2.4, 11.2, 59.8, 86.0, { topY: 1.8 }),
      // S-curve back left across to center x = 0 on ice
      rectDeck('c5-return-west', -4.2, 11.2, 86.0, 93.0, { topY: 1.8 }),
      deck('c5-high-ice', 93.0, 118.0, { minX: -4.2, maxX: 4.2, topY: 1.8, surface: 'ice' }),
      // Stepped jump down to icy finale
      deck('c5-drop-step', 119.2, 124.0, { minX: -4.2, maxX: 4.2, topY: 0.9 }),
      deck('c5-finish', 125.1, 156.0, { minX: -4.8, maxX: 4.8 }),
    ],
    movingPlatforms: [
      verticalElevator('c5-elev-east', 52.8, 59.0, 0, 1.8, 1.35, 0, 2.8, 10.8),
    ],
    barriers: [
      sideLowGap('c5-side-low', 3.0, 25.2, 32.2, 0),
      lowGap('c5-east-mov-low', 42.0, 0, {
        minX: 2.4,
        maxX: 11.2,
        moveAxis: 'z',
        moveAmplitude: 1.4,
        moveSpeed: 1.2,
      }),
      slidingGateX('c5-ice-door', 105.0, 0, 2.0, 2.2, 1.5, 0, 1.8),
      highWall('c5-fin-high', 136.0),
      ...narrowGate('c5-fin-gate', 144.0, 2.15),
    ],
    spinners: [
      spinner('c5-abyss-spin', 16.5, 1.25, { centerX: 0, centerY: 0.7, halfLength: 3.1 }),
    ],
    pendulums: [
      pendulum('c5-east-pend-1', 69.0, 1.9, 0, 1.8, 6.8),
      pendulum('c5-east-pend-2', 78.0, 1.9, Math.PI, 1.8, 6.8),
    ],
    windZones: [
      windZone('c5-wind-ice', 96.0, 115.0, -10.5, 0, 1.8),
      windZone('c5-wind-fin', 128.0, 142.0, 9.8, 1.5, 0),
    ],
  },
);

// =====================================================================
// MAP 2: CÔNG TRƯỜNG CAO ỐC — 5 Signature Courses
// =====================================================================

// Sky 1: Giàn Giáo Bình Minh — Early vertical elevator to upper tier + fragile planks
const SKY_1 = makeCourse(
  GLASS_LEVEL_THEMES['sky_scaffold:1'],
  72,
  [
    { name: 'Thang Nâng Tầng Hạ', startZ: 0, endZ: 32, spawnY: 0 },
    { name: 'Giàn Thép Tầng Hai', startZ: 32, endZ: 72, spawnY: 1.8 },
  ],
  {
    platforms: [
      deck('s1-start', -1.5, 11.0),
      deck('s1-frag-1', 12.1, 17.6, {
        fragile: { fallDelaySec: 2.0, respawnDelaySec: 3.0 },
      }),
      deck('s1-pre-elev', 18.7, 23.0),
      deck('s1-upper-a', 30.8, 49.0, { topY: 1.8 }),
      deck('s1-frag-2', 50.1, 56.1, {
        topY: 1.8,
        fragile: { fallDelaySec: 2.0, respawnDelaySec: 3.0 },
      }),
      deck('s1-finish', 57.2, 76.0, { minX: -4.8, maxX: 4.8, topY: 1.8 }),
    ],
    movingPlatforms: [
      verticalElevator('s1-elev-1', 23.8, 30.0, 0, 1.8, 1.25),
    ],
    barriers: [
      highWall('s1-high-1', 6.5),
      lowGap('s1-low-1', 39.5, 1.8),
      highWall('s1-high-2', 64.0, { baseY: 1.8 }),
    ],
  },
);

// Sky 2: Sân Cần Cẩu Hoàng Hôn — Wide crimson steel arena + X-sliding steel doors + overhead cranes
const SKY_2 = makeCourse(
  GLASS_LEVEL_THEMES['sky_scaffold:2'],
  98,
  [
    { name: 'Cửa Thép Trượt Ngang', startZ: 0, endZ: 34 },
    { name: 'Đảo Ván Giòn Hoàng Hôn', startZ: 34, endZ: 68 },
    { name: 'Cặp Cần Cẩu Đỉnh Cao', startZ: 68, endZ: 98 },
  ],
  {
    platforms: [
      rectDeck('s2-wide-1', -5.6, 5.6, -1.5, 36.0),
      // Staggered fragile stepping island pair
      rectDeck('s2-isl-l', -4.2, -0.8, 37.1, 44.0, {
        fragile: { fallDelaySec: 1.8, respawnDelaySec: 2.8 },
      }),
      rectDeck('s2-isl-r', 0.8, 4.2, 41.0, 48.0, {
        fragile: { fallDelaySec: 1.8, respawnDelaySec: 2.8 },
      }),
      deck('s2-mid-solid', 49.1, 56.0),
      deck('s2-frag-3', 57.1, 63.1, {
        fragile: { fallDelaySec: 1.7, respawnDelaySec: 2.8 },
      }),
      rectDeck('s2-finish-arena', -5.4, 5.4, 64.2, 102.0),
    ],
    barriers: [
      slidingGateX('s2-slide-1', 12.0, 0, 2.4, 3.0, 1.4, 0),
      slidingGateX('s2-slide-2', 24.0, 0, 2.4, 3.0, 1.4, Math.PI),
      lowGap('s2-low-fin', 88.0, 0, { minX: -5.4, maxX: 5.4 }),
    ],
    spinners: [
      spinner('s2-crane-1', 73.0, 1.15, { centerY: 1.65, halfHeight: 0.3, halfLength: 3.8 }),
      spinner('s2-crane-2', 81.5, -1.2, { centerY: 1.65, halfHeight: 0.3, halfLength: 3.8 }),
    ],
  },
);

// Sky 3: Tháp Thang Máy Lệch Tầng — Floodlit Night 3-tier climb via Split Out-of-Phase Twin Elevators!
const SKY_3 = makeCourse(
  GLASS_LEVEL_THEMES['sky_scaffold:3'],
  118,
  [
    { name: 'Thang Máy Lệch Pha 1', startZ: 0, endZ: 49, spawnY: 0 },
    { name: 'Giàn Giáo Tầng Hai', startZ: 49, endZ: 72, spawnY: 1.8 },
    { name: 'Cầu Đôi Tháp Đêm', startZ: 72, endZ: 118, spawnY: 3.4 },
  ],
  {
    platforms: [
      deck('s3-t0-start', -1.5, 16.0),
      ...twinRails('s3-t1-rails', 24.4, 48.0, {
        topY: 1.8,
        fragileLeft: { fallDelaySec: 1.8, respawnDelaySec: 3.0 },
      }),
      deck('s3-t1-hub', 48.0, 62.0, { topY: 1.8 }),
      deck('s3-t2-land', 70.4, 76.0, { minX: -4.2, maxX: 4.2, topY: 3.4 }),
      ...twinRails('s3-t2-rails', 76.0, 98.0, {
        topY: 3.4,
        fragileRight: { fallDelaySec: 1.8, respawnDelaySec: 3.0 },
      }),
      deck('s3-t2-finish', 98.0, 122.0, { minX: -4.8, maxX: 4.8, topY: 3.4 }),
    ],
    movingPlatforms: [
      // Split out-of-phase elevators (phase 0 vs 0.65 -> max ΔY = 1.8 * sin(0.325) ≈ 0.57m!)
      verticalElevator('s3-elev1-l', 16.8, 23.6, 0, 1.8, 1.25, 0, -3.3, -0.9),
      verticalElevator('s3-elev1-r', 16.8, 23.6, 0, 1.8, 1.25, 0.65, 0.9, 3.3),
      // Second split pair lifting 1.8 -> 3.4
      verticalElevator('s3-elev2-l', 62.8, 69.6, 1.8, 3.4, 1.25, 0.65, -3.3, -0.9),
      verticalElevator('s3-elev2-r', 62.8, 69.6, 1.8, 3.4, 1.25, 0, 0.9, 3.3),
    ],
    barriers: [
      lowGap('s3-low-t0', 9.0),
      lowGap('s3-low-t1', 55.0, 1.8),
      highWall('s3-high-t2', 105.0, { baseY: 3.4 }),
    ],
    spinners: [
      spinner('s3-crane-t2', 87.0, 1.2, { centerX: 0, centerY: 3.4 + 1.65, halfHeight: 0.3 }),
    ],
  },
);

// Sky 4: Dầm Vuông Góc Chữ L — Dramatic 90-degree East L-bend sky girder + fierce crosswinds + sideways gates
const SKY_4 = makeCourse(
  GLASS_LEVEL_THEMES['sky_scaffold:4'],
  136,
  [
    { name: 'Gió Tạt Dầm Thẳng', startZ: 0, endZ: 34, centerX: 0 },
    { name: 'Cua Vuông 90° Phía Đông', startZ: 34, endZ: 70, centerX: 9.0 },
    { name: 'Chuỗi Ván Siêu Giòn', startZ: 70, endZ: 104, centerX: 9.0 },
    { name: 'Rẽ Ngược Về Đích', startZ: 104, endZ: 136, centerX: 0 },
  ],
  {
    platforms: [
      deck('s4-entry', -1.5, 22.0),
      // Sharp 90 deg East girder to x = +9.0
      rectDeck('s4-east-girder', -3.0, 13.4, 22.0, 29.0),
      rectDeck('s4-east-corridor', 4.8, 13.2, 29.0, 62.0),
      // Alternating fragile island sequence along East sky track (x = 9.0)
      rectDeck('s4-frag-1', 5.2, 12.8, 63.1, 69.0, {
        fragile: { fallDelaySec: 1.5, respawnDelaySec: 2.8 },
      }),
      rectDeck('s4-solid-cp3', 4.8, 13.2, 70.1, 76.0),
      rectDeck('s4-frag-2', 5.2, 12.8, 77.1, 83.0, {
        fragile: { fallDelaySec: 1.5, respawnDelaySec: 2.8 },
      }),
      rectDeck('s4-frag-3', 5.2, 12.8, 84.1, 90.0, {
        fragile: { fallDelaySec: 1.5, respawnDelaySec: 2.8 },
      }),
      rectDeck('s4-east-turn-back', -4.2, 13.2, 91.1, 98.0),
      // Back to center Z corridor
      rectDeck('s4-finish', -4.8, 4.8, 98.0, 140.0),
    ],
    barriers: [
      highWall('s4-high-1', 11.5),
      sideLowGap('s4-east-side-low', 2.0, 22.2, 28.8, 0),
      sideHighWall('s4-east-side-high', 6.5, 22.2, 28.8, 0),
      lowGap('s4-east-low', 44.0, 0, { minX: 4.8, maxX: 13.2 }),
      sideHighWall('s4-back-side-high', 3.5, 91.3, 97.8, 0),
      slidingGateX('s4-fin-slide', 114.0, 0, 2.0, 2.4, 1.5, 0),
      lowGap('s4-fin-low', 126.0),
    ],
    windZones: [
      windZone('s4-wind-east', 36.0, 56.0, -9.8, 0, 0, 4.8, 13.2),
    ],
    pendulums: [
      pendulum('s4-pend-fin', 108.0, 1.85, 0),
    ],
    spinners: [
      spinner('s4-crane-east', 51.0, 1.15, {
        centerX: 9.0,
        centerY: 1.65,
        halfHeight: 0.3,
        halfLength: 3.4,
      }),
    ],
  },
);

// Sky 5: Bão Sét Nóc Chọc Trời — Penthouse Storm Climb (y=0 -> +2.2 -> +4.0) + Z-ferry + Twin Sky Rails
const SKY_5 = makeCourse(
  GLASS_LEVEL_THEMES['sky_scaffold:5'],
  156,
  [
    { name: 'Thang Thép Bão Đêm', startZ: 0, endZ: 30, spawnY: 0 },
    { name: 'Cửa Trượt Đảo Giòn', startZ: 30, endZ: 62, spawnY: 2.2 },
    { name: 'Ray Đôi Tầng Bốn Mét', startZ: 62, endZ: 94, spawnY: 4.0 },
    { name: 'Phà Không Trung Cần Cẩu', startZ: 94, endZ: 128, spawnY: 4.0 },
    { name: 'Bãi Đáp Trực Thăng', startZ: 128, endZ: 156, spawnY: 4.0 },
  ],
  {
    platforms: [
      deck('s5-t0-start', -1.5, 16.0),
      deck('s5-t1-a', 23.8, 37.0, { topY: 2.2 }),
      deck('s5-t1-frag', 38.1, 44.1, {
        topY: 2.2,
        fragile: { fallDelaySec: 1.4, respawnDelaySec: 2.8 },
      }),
      deck('s5-t1-b', 45.2, 52.0, { topY: 2.2 }),
      deck('s5-t2-hub', 59.8, 70.0, { topY: 4.0 }),
      ...twinRails('s5-t2-rails', 70.0, 92.0, {
        topY: 4.0,
        fragileLeft: { fallDelaySec: 1.5, respawnDelaySec: 2.8 },
      }),
      deck('s5-t2-pre-ferry', 92.0, 99.0, { minX: -4.2, maxX: 4.2, topY: 4.0 }),
      deck('s5-t2-land', 120.5, 132.0, { minX: -4.2, maxX: 4.2, topY: 4.0 }),
      rectDeck('s5-narrow-beam', -2.8, 2.8, 132.0, 146.0, { topY: 4.0 }),
      rectDeck('s5-helipad', -4.8, 4.8, 146.0, 160.0, { topY: 4.0 }),
    ],
    movingPlatforms: [
      verticalElevator('s5-elev-1', 16.8, 23.0, 0, 2.2, 1.35),
      verticalElevator('s5-elev-2', 52.8, 59.0, 2.2, 4.0, 1.35, Math.PI * 0.5),
      // Longitudinal sky ferry at +4.0m
      longitudinalFerry('s5-sky-ferry', -3.8, 3.8, 105.5, 113.8, 6.2, 0.8, -Math.PI * 0.5, 4.0),
    ],
    barriers: [
      highWall('s5-high-0', 8.0),
      slidingGateX('s5-slide-1', 33.5, 0, 2.1, 2.3, 1.55, 0, 2.2),
      lowGap('s5-ferry-beam', 109.5, 4.0, { minX: -4.2, maxX: 4.2 }),
      lowGap('s5-helipad-low', 139.0, 4.0, { minX: -2.8, maxX: 2.8 }),
    ],
    spinners: [
      spinner('s5-crane-abyss', 84.0, 1.3, { centerX: 0, centerY: 4.0 + 1.65, halfHeight: 0.3 }),
      spinner('s5-crane-end', 151.0, -1.35, { centerX: 0, centerY: 4.0 + 1.65, halfHeight: 0.3 }),
    ],
    windZones: [
      windZone('s5-storm-wind', 132.5, 145.5, 10.2, 0, 4.0, -3.0, 3.0),
    ],
  },
);

// =====================================================================
// MAP 3: XƯỞNG KẸO BĂNG CHUYỀN — 5 Signature Courses
// =====================================================================

// Candy 1: Dây Chuyền Kẹo Dẻo — Z-shaped conveyor turning +X + gentle piston
const CANDY_1 = makeCourse(
  GLASS_LEVEL_THEMES['candy_factory:1'],
  72,
  [
    { name: 'Dây Chuyền Đẩy Tới', startZ: 0, endZ: 36, centerX: 0 },
    { name: 'Cua Kẹo Ngang & Piston', startZ: 36, endZ: 72, centerX: 5.5 },
  ],
  {
    platforms: [
      deck('cf1-start', -1.5, 8.0),
      deck('cf1-conv-fwd', 8.0, 24.0, { conveyorVz: 2.0 }),
      // Turn +5.5 East along lateral belt!
      rectDeck('cf1-conv-east', -4.6, 10.2, 24.0, 35.0, { conveyorVx: 2.0 }),
      rectDeck('cf1-east-lane', 1.0, 10.2, 35.0, 62.0),
      // Glide slightly back to center finish deck
      rectDeck('cf1-back', -4.8, 10.2, 62.0, 76.0),
    ],
    barriers: [
      lowGap('cf1-low-1', 15.0),
      candyPiston('cf1-piston-1', 45.0, 1.4, 0, 0.75, 5.6, 4.6),
      highWall('cf1-high-1', 55.0, { centerX: 5.6, halfWidth: 1.2 }),
    ],
  },
);

// Candy 2: Đường Trượt Bạc Hà — Stage 1 Tilt Gate -> Stage 2 Opposing Twin-Rail Mint Conveyors -> Stage 3 Reversed Tilt!
const CANDY_2 = makeCourse(
  GLASS_LEVEL_THEMES['candy_factory:2'],
  98,
  [
    { name: 'Cổng Chéo Bạc Hà (Q+E)', startZ: 0, endZ: 32 },
    { name: 'Hai Băng Chuyền Ngược Chiều', startZ: 32, endZ: 64 },
    { name: 'Cổng Nghiêng Về Đích', startZ: 64, endZ: 98 },
  ],
  {
    platforms: [
      deck('cf2-s1-mint', -1.5, 34.0),
      // Opposing Twin-Rail Conveyors across open mint chasm!
      ...twinRails('cf2-oppose', 34.0, 61.0, {
        surfaceLeft: 'ice',
        surfaceRight: 'ice',
        conveyorVzLeft: 2.0,
        conveyorVzRight: -1.9,
      }),
      deck('cf2-s3-mint', 61.0, 102.0, { minX: -4.8, maxX: 4.8 }),
    ],
    barriers: [
      ...tiltGate('cf2-tilt-1', 14.0, false),
      ...tiltGate('cf2-tilt-2', 24.0, false),
      lowGap('cf2-s2-over', 47.5),
      ...tiltGate('cf2-tilt-3', 75.0, true),
      highWall('cf2-high-end', 87.0),
    ],
  },
);

// Candy 3: Lò Dập Socola Đêm — 3-Turn Zig-Zag Cocoa Track (x: -5.5 <-> +5.5) + triple out-of-phase pistons
const CANDY_3 = makeCourse(
  GLASS_LEVEL_THEMES['candy_factory:3'],
  118,
  [
    { name: 'Băng Chuyền Cacao Trái', startZ: 0, endZ: 36, centerX: 0 },
    { name: 'Lò Piston Chuyển Nhánh Phải', startZ: 36, endZ: 84, centerX: -5.5 },
    { name: 'Kẹo Mút Xoay Về Đích', startZ: 84, endZ: 118, centerX: 0 },
  ],
  {
    platforms: [
      rectDeck('cf3-entry', -4.6, 4.6, -1.5, 10.0),
      rectDeck('cf3-zag-w1', -10.1, 4.6, 10.0, 18.0, { conveyorVx: -2.6 }),
      rectDeck('cf3-west-run', -10.1, -0.9, 18.0, 42.0),
      // Cross East under pistons!
      rectDeck('cf3-cross-e', -10.1, 10.1, 42.0, 50.0, { conveyorVx: 2.8 }),
      rectDeck('cf3-east-run', 0.9, 10.1, 50.0, 74.0),
      // Return Center
      rectDeck('cf3-back-center', -4.8, 10.1, 74.0, 82.0, { conveyorVx: -2.2 }),
      rectDeck('cf3-fin', -4.8, 4.8, 82.0, 122.0),
    ],
    barriers: [
      candyPiston('cf3-p1', 22.5, 1.85, 0, 0.75, -5.5, 4.6),
      candyPiston('cf3-p2', 30.5, 1.85, Math.PI, 0.75, -5.5, 4.6),
      candyPiston('cf3-p3', 59.0, 1.9, Math.PI * 0.5, 0.75, 5.5, 4.6),
      sideLowGap('cf3-cocoa-side', -1.0, 42.2, 49.8, 0),
      highWall('cf3-fin-high', 106.0),
    ],
    spinners: [
      spinner('cf3-lollipop-1', 93.0, 1.25),
    ],
  },
);

// Candy 4: Mê Cung Đóng Gói Neon — High-speed conveyors -> Z-ferry + X-sliding gates + reversed Tilt Gates
const CANDY_4 = makeCourse(
  GLASS_LEVEL_THEMES['candy_factory:4'],
  138,
  [
    { name: 'Dây Chuyền Siêu Tốc', startZ: 0, endZ: 33 },
    { name: 'Phà Đóng Gói Dọc Z', startZ: 33, endZ: 70 },
    { name: 'Cặp Cổng Chéo Đảo Dấu', startZ: 70, endZ: 104 },
    { name: 'Băng Chuyền Cửa Đóng Gói', startZ: 104, endZ: 138 },
  ],
  {
    platforms: [
      deck('cf4-s1-start', -1.5, 9.0),
      deck('cf4-s1-conv', 9.0, 31.5, { conveyorVz: 3.3 }),
      deck('cf4-s1-dock', 31.5, 36.0),
      // Gap from z=36..60.4 bridged by longitudinal Z-ferry!
      deck('cf4-s3-land', 60.4, 106.0),
      deck('cf4-s4-conv', 106.0, 125.0, { conveyorVx: -3.2 }),
      deck('cf4-s4-finish', 125.0, 142.0, { minX: -4.8, maxX: 4.8 }),
    ],
    movingPlatforms: [
      longitudinalFerry('cf4-z-ferry', -4.0, 4.0, 44.0, 52.2, 7.2, 0.78, -Math.PI * 0.5, 0),
    ],
    barriers: [
      slidingGateX('cf4-slide-1', 21.0, 0, 2.0, 2.6, 1.5, 0),
      lowGap('cf4-ferry-beam', 47.5),
      ...tiltGate('cf4-tilt-a', 76.0, false),
      ...tiltGate('cf4-tilt-b', 87.5, true),
      slidingGateX('cf4-slide-2', 115.0, 0, 2.1, 2.5, 1.65, Math.PI),
      lowGap('cf4-fin-low', 132.0),
    ],
  },
);

// Candy 5: Đại Tiệc Kẹo Cầu Vồng — Grand Multi-Biome Confectionery Finale!
const CANDY_5 = makeCourse(
  GLASS_LEVEL_THEMES['candy_factory:5'],
  158,
  [
    { name: 'Kẹo Bạc Hà Ngược Chiều', startZ: 0, endZ: 33, centerX: 0 },
    { name: 'S-Curve Băng Chuyền Ngang', startZ: 33, endZ: 64, centerX: 6.5 },
    { name: 'Dập Piston Trên Cao (+2m)', startZ: 64, endZ: 100, spawnY: 2.0, centerX: 6.5 },
    { name: 'Cổng Chéo Cầu Vồng', startZ: 100, endZ: 130, spawnY: 2.0, centerX: 0 },
    { name: 'Nước Rút Về Xưởng Chính', startZ: 130, endZ: 158, spawnY: 0, centerX: 0 },
  ],
  {
    platforms: [
      deck('cf5-s1-start', -1.5, 6.0),
      ...twinRails('cf5-s1-oppose', 6.0, 25.0, {
        conveyorVzLeft: 2.1,
        conveyorVzRight: -2.0,
      }),
      // Sweep East +6.5
      rectDeck('cf5-s2-arm-e', -4.0, 11.1, 25.0, 32.0, { conveyorVx: 3.4 }),
      rectDeck('cf5-s2-land', 1.9, 11.1, 32.0, 37.0),
      rectDeck('cf5-s2-east-conv', 1.9, 11.1, 37.0, 56.0, { conveyorVz: 2.6 }),
      // Climb elevator to y = 2.0
      rectDeck('cf5-s3-high', 1.9, 11.1, 63.8, 92.0, { topY: 2.0 }),
      // Sweep back West to center at +2.0m
      rectDeck('cf5-s4-back', -4.6, 11.1, 92.0, 99.0, { topY: 2.0, conveyorVx: -3.2 }),
      deck('cf5-s4-center', 99.0, 122.0, { topY: 2.0 }),
      // Drop-step to final twin-rail candy sprint
      deck('cf5-s5-drop', 123.1, 128.5, { topY: 1.0 }),
      ...twinRails('cf5-s5-twin', 129.6, 149.0, { topY: 0 }),
      deck('cf5-s5-finish', 149.0, 162.0, { minX: -4.8, maxX: 4.8 }),
    ],
    movingPlatforms: [
      verticalElevator('cf5-elev-candy', 56.8, 63.0, 0, 2.0, 1.35, 0, 2.2, 10.8),
    ],
    barriers: [
      lowGap('cf5-s1-low', 16.0),
      slidingGateX('cf5-s2-slide', 44.0, 6.5, 1.9, 2.4, 1.5, 0),
      candyPiston('cf5-piston-hi-1', 73.0, 2.2, 0, 0.75, 6.5, 4.6, 2.0),
      candyPiston('cf5-piston-hi-2', 82.0, 2.2, Math.PI * 0.8, 0.75, 6.5, 4.6, 2.0),
      ...tiltGate('cf5-s4-tilt-a', 107.0, true, 0, 2.0),
      ...tiltGate('cf5-s4-tilt-b', 115.5, false, 0, 2.0),
      lowGap('cf5-s5-fin-low', 153.5),
    ],
    pendulums: [
      pendulum('cf5-fin-pend-1', 139.0, 2.0, 0),
    ],
  },
);

/** All 15 handcrafted Glass Carry courses keyed by `"${mapPackId}:${level}"`. */
export const GLASS_LEVEL_COURSES: Readonly<Record<string, CourseDef>> = {
  'cabin_bridge:1': CABIN_1,
  'cabin_bridge:2': CABIN_2,
  'cabin_bridge:3': CABIN_3,
  'cabin_bridge:4': CABIN_4,
  'cabin_bridge:5': CABIN_5,
  'sky_scaffold:1': SKY_1,
  'sky_scaffold:2': SKY_2,
  'sky_scaffold:3': SKY_3,
  'sky_scaffold:4': SKY_4,
  'sky_scaffold:5': SKY_5,
  'candy_factory:1': CANDY_1,
  'candy_factory:2': CANDY_2,
  'candy_factory:3': CANDY_3,
  'candy_factory:4': CANDY_4,
  'candy_factory:5': CANDY_5,
};

/** Returns the CourseDef for a Glass Carry map pack and level number, falling back to `cabin_bridge:1`. */
export function getGlassCourseForStage(
  mapPackId: string,
  level: number,
): CourseDef {
  return (
    GLASS_LEVEL_COURSES[`${mapPackId}:${level}`] ??
    GLASS_LEVEL_COURSES[`${mapPackId}:1`] ??
    CABIN_1
  );
}
