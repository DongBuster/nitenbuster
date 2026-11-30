import type {
  RoyaleBush,
  RoyaleHealingShrine,
  RoyaleObstacle,
  RoyaleStormPhase,
  RoyaleStormState,
  RoyaleZoneId,
  RoyaleZoneSpec,
} from './types.ts';

export const ROYALE_WORLD_SIZE = 2800;
export const ROYALE_CENTER = 1400;
export const ROYALE_SPAWN_RING_RADIUS = 1080;
export const ROYALE_INITIAL_SAFE_RADIUS = 1360;

export interface RoyaleSpawnPoint {
  x: number;
  y: number;
  aimAngle: number;
}

export interface RoyaleChestSpawn {
  id: string;
  tier: 'medium' | 'golden';
  x: number;
  y: number;
  spawnAtSec: number;
  zoneId: RoyaleZoneId;
}

export const ROYALE_ZONES: Record<RoyaleZoneId, RoyaleZoneSpec> = {
  pine_woods: {
    id: 'pine_woods',
    name: 'Rừng Thông Ẩn Nấp',
    centerX: 620,
    centerY: 620,
    radius: 500,
    groundColor: '#132A24',
    accentColor: '#22C55E',
  },
  ice_ruins: {
    id: 'ice_ruins',
    name: 'Di Tích Băng Cổ',
    centerX: 2180,
    centerY: 620,
    radius: 480,
    groundColor: '#1E293B',
    accentColor: '#38BDF8',
  },
  slip_lake: {
    id: 'slip_lake',
    name: 'Hồ Trượt Băng',
    centerX: 620,
    centerY: 2180,
    radius: 480,
    groundColor: '#0E3A4F',
    accentColor: '#22D3EE',
  },
  crystal_mine: {
    id: 'crystal_mine',
    name: 'Mỏ Tinh Thể Rực Cháy',
    centerX: 2180,
    centerY: 2180,
    radius: 480,
    groundColor: '#2C1622',
    accentColor: '#F43F5E',
  },
  core_arena: {
    id: 'core_arena',
    name: 'Đấu Trường Lõi',
    centerX: ROYALE_CENTER,
    centerY: ROYALE_CENTER,
    radius: 380,
    groundColor: '#263248',
    accentColor: '#FACC15',
  },
};

export const ROYALE_ZONE_IDS = Object.keys(ROYALE_ZONES) as RoyaleZoneId[];

/**
 * Deterministic solid cover across all 5 zones.
 * Placed intentionally outside the r=1080 spawn ring band [1035..1125]
 * and outside the Core Arena center (r < 245) so spawns and Golden Chests stay clear.
 */
export const ROYALE_OBSTACLES: readonly RoyaleObstacle[] = [
  // Pine Woods (Top-Left)
  { id: 'tree_pw_1', kind: 'tree', x: 760, y: 760, w: 54, h: 54, wallHeight: 40, zoneId: 'pine_woods', blocksProjectiles: true },
  { id: 'tree_pw_2', kind: 'tree', x: 860, y: 640, w: 52, h: 52, wallHeight: 38, zoneId: 'pine_woods', blocksProjectiles: true },
  { id: 'tree_pw_3', kind: 'tree', x: 640, y: 860, w: 52, h: 52, wallHeight: 38, zoneId: 'pine_woods', blocksProjectiles: true },
  { id: 'tree_pw_4', kind: 'tree', x: 420, y: 420, w: 56, h: 56, wallHeight: 42, zoneId: 'pine_woods', blocksProjectiles: true },
  { id: 'tree_pw_5', kind: 'tree', x: 340, y: 620, w: 54, h: 54, wallHeight: 38, zoneId: 'pine_woods', blocksProjectiles: true },
  { id: 'tree_pw_6', kind: 'tree', x: 620, y: 340, w: 54, h: 54, wallHeight: 38, zoneId: 'pine_woods', blocksProjectiles: true },

  // Ancient Ice Ruins (Top-Right)
  { id: 'wall_ir_1', kind: 'wall', x: 1860, y: 760, w: 120, h: 36, wallHeight: 36, zoneId: 'ice_ruins', blocksProjectiles: true },
  { id: 'pillar_ir_2', kind: 'pillar', x: 1960, y: 920, w: 56, h: 56, wallHeight: 42, zoneId: 'ice_ruins', blocksProjectiles: true },
  { id: 'wall_ir_3', kind: 'wall', x: 1760, y: 600, w: 36, h: 110, wallHeight: 36, zoneId: 'ice_ruins', blocksProjectiles: true },
  { id: 'wall_ir_4', kind: 'wall', x: 2260, y: 360, w: 130, h: 36, wallHeight: 36, zoneId: 'ice_ruins', blocksProjectiles: true },
  { id: 'pillar_ir_5', kind: 'pillar', x: 2380, y: 520, w: 56, h: 56, wallHeight: 42, zoneId: 'ice_ruins', blocksProjectiles: true },
  { id: 'wall_ir_6', kind: 'wall', x: 2100, y: 320, w: 36, h: 110, wallHeight: 36, zoneId: 'ice_ruins', blocksProjectiles: true },

  // Frozen Slip Lake (Bottom-Left) — open sightlines in lake center, edge cover only
  { id: 'pillar_sl_1', kind: 'pillar', x: 840, y: 1920, w: 52, h: 52, wallHeight: 38, zoneId: 'slip_lake', blocksProjectiles: true },
  { id: 'rock_sl_2', kind: 'rock', x: 360, y: 2040, w: 60, h: 52, wallHeight: 30, zoneId: 'slip_lake', blocksProjectiles: true },
  { id: 'rock_sl_3', kind: 'rock', x: 740, y: 2400, w: 60, h: 52, wallHeight: 30, zoneId: 'slip_lake', blocksProjectiles: true },

  // Ember Crystal Mine (Bottom-Right) — choke ridges
  { id: 'rock_cm_1', kind: 'rock', x: 1880, y: 1860, w: 120, h: 42, wallHeight: 34, zoneId: 'crystal_mine', blocksProjectiles: true },
  { id: 'rock_cm_2', kind: 'rock', x: 1920, y: 2040, w: 42, h: 110, wallHeight: 34, zoneId: 'crystal_mine', blocksProjectiles: true },
  { id: 'rock_cm_3', kind: 'rock', x: 2060, y: 1840, w: 44, h: 110, wallHeight: 34, zoneId: 'crystal_mine', blocksProjectiles: true },
  { id: 'rock_cm_4', kind: 'rock', x: 2260, y: 2260, w: 120, h: 44, wallHeight: 36, zoneId: 'crystal_mine', blocksProjectiles: true },
  { id: 'rock_cm_5', kind: 'rock', x: 2380, y: 2060, w: 44, h: 120, wallHeight: 36, zoneId: 'crystal_mine', blocksProjectiles: true },
  { id: 'rock_cm_6', kind: 'rock', x: 2060, y: 2380, w: 120, h: 44, wallHeight: 36, zoneId: 'crystal_mine', blocksProjectiles: true },

  // Core Arena (Center) — 4 outer marble pillars, center clear for Golden Chests & Sudden Death
  { id: 'pillar_ca_1', kind: 'pillar', x: 1170, y: 1170, w: 52, h: 52, wallHeight: 44, zoneId: 'core_arena', blocksProjectiles: true },
  { id: 'pillar_ca_2', kind: 'pillar', x: 1578, y: 1170, w: 52, h: 52, wallHeight: 44, zoneId: 'core_arena', blocksProjectiles: true },
  { id: 'pillar_ca_3', kind: 'pillar', x: 1170, y: 1578, w: 52, h: 52, wallHeight: 44, zoneId: 'core_arena', blocksProjectiles: true },
  { id: 'pillar_ca_4', kind: 'pillar', x: 1578, y: 1578, w: 52, h: 52, wallHeight: 44, zoneId: 'core_arena', blocksProjectiles: true },
];

export const ROYALE_BUSHES: readonly RoyaleBush[] = [
  // Pine Woods (8 clusters)
  { id: 'bush_pw_1', x: 540, y: 540, radius: 74, zoneId: 'pine_woods' },
  { id: 'bush_pw_2', x: 680, y: 500, radius: 68, zoneId: 'pine_woods' },
  { id: 'bush_pw_3', x: 500, y: 680, radius: 68, zoneId: 'pine_woods' },
  { id: 'bush_pw_4', x: 740, y: 640, radius: 66, zoneId: 'pine_woods' },
  { id: 'bush_pw_5', x: 640, y: 740, radius: 66, zoneId: 'pine_woods' },
  { id: 'bush_pw_6', x: 420, y: 560, radius: 64, zoneId: 'pine_woods' },
  { id: 'bush_pw_7', x: 560, y: 420, radius: 64, zoneId: 'pine_woods' },
  { id: 'bush_pw_8', x: 840, y: 820, radius: 70, zoneId: 'pine_woods' },

  // Ice Ruins
  { id: 'bush_ir_1', x: 2020, y: 720, radius: 62, zoneId: 'ice_ruins' },
  { id: 'bush_ir_2', x: 2260, y: 480, radius: 60, zoneId: 'ice_ruins' },

  // Slip Lake perimeter
  { id: 'bush_sl_1', x: 880, y: 2060, radius: 60, zoneId: 'slip_lake' },
  { id: 'bush_sl_2', x: 500, y: 2360, radius: 60, zoneId: 'slip_lake' },

  // Crystal Mine
  { id: 'bush_cm_1', x: 1980, y: 1980, radius: 60, zoneId: 'crystal_mine' },
  { id: 'bush_cm_2', x: 2220, y: 2340, radius: 60, zoneId: 'crystal_mine' },

  // Core Arena rim
  { id: 'bush_ca_1', x: 1400, y: 1080, radius: 58, zoneId: 'core_arena' },
  { id: 'bush_ca_2', x: 1400, y: 1720, radius: 58, zoneId: 'core_arena' },
];

export const ROYALE_HEALING_SHRINE: RoyaleHealingShrine = {
  id: 'shrine_slip_lake',
  x: 620,
  y: 2180,
  radius: 75,
  healPerSecRatio: 0.12,
  cooldownSec: 25,
};

export const ROYALE_CHEST_SPAWNS: readonly RoyaleChestSpawn[] = [
  { id: 'chest_ir_1', tier: 'medium', x: 2120, y: 560, spawnAtSec: 0, zoneId: 'ice_ruins' },
  { id: 'chest_ir_2', tier: 'medium', x: 2240, y: 740, spawnAtSec: 30, zoneId: 'ice_ruins' },
  { id: 'chest_pw_1', tier: 'medium', x: 600, y: 600, spawnAtSec: 15, zoneId: 'pine_woods' },
  { id: 'chest_cm_1', tier: 'medium', x: 2180, y: 2120, spawnAtSec: 15, zoneId: 'crystal_mine' },
  { id: 'chest_sl_1', tier: 'medium', x: 500, y: 2060, spawnAtSec: 25, zoneId: 'slip_lake' },
  { id: 'chest_core_gold_1', tier: 'golden', x: ROYALE_CENTER, y: ROYALE_CENTER, spawnAtSec: 60, zoneId: 'core_arena' },
  { id: 'chest_core_gold_2', tier: 'golden', x: ROYALE_CENTER, y: ROYALE_CENTER, spawnAtSec: 150, zoneId: 'core_arena' },
];

interface StormPhaseSegment {
  phase: RoyaleStormPhase;
  phaseLabel: string;
  startSec: number;
  endSec: number;
  startRadius: number;
  endRadius: number;
  damagePerSec: number;
}

const STORM_SEGMENTS: readonly StormPhaseSegment[] = [
  {
    phase: 'early_farm',
    phaseLabel: 'Khởi Động & Farm XP',
    startSec: 0,
    endSec: 60,
    startRadius: 1360,
    endRadius: 1360,
    damagePerSec: 0,
  },
  {
    phase: 'first_shrink',
    phaseLabel: 'Bão Tuyết Thu Hẹp',
    startSec: 60,
    endSec: 90,
    startRadius: 1360,
    endRadius: 920,
    damagePerSec: 8,
  },
  {
    phase: 'most_wanted',
    phaseLabel: 'Truy Nã Kẻ Mạnh Nhất',
    startSec: 90,
    endSec: 165,
    startRadius: 920,
    endRadius: 560,
    damagePerSec: 14,
  },
  {
    phase: 'endgame',
    phaseLabel: 'Bo Cuối Căng Thẳng',
    startSec: 165,
    endSec: 230,
    startRadius: 560,
    endRadius: 260,
    damagePerSec: 22,
  },
  {
    phase: 'sudden_death',
    phaseLabel: 'Tử Chiến Tuyệt Đối',
    startSec: 230,
    endSec: 285,
    startRadius: 260,
    endRadius: 0,
    damagePerSec: 35,
  },
];

export function getSpawnPositions(count: number): RoyaleSpawnPoint[] {
  if (count <= 0) return [];
  const spawns: RoyaleSpawnPoint[] = [];
  for (let i = 0; i < count; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI * 2) / count;
    const rawX = ROYALE_CENTER + Math.cos(angle) * ROYALE_SPAWN_RING_RADIUS;
    const rawY = ROYALE_CENTER + Math.sin(angle) * ROYALE_SPAWN_RING_RADIUS;
    const resolved = resolveCircleObstacles(rawX, rawY, 20);
    const aimAngle = Math.atan2(ROYALE_CENTER - resolved.y, ROYALE_CENTER - resolved.x);
    spawns.push({ x: resolved.x, y: resolved.y, aimAngle });
  }
  return spawns;
}

export function getStormState(elapsedSec: number): RoyaleStormState {
  const t = Math.max(0, elapsedSec);

  for (const seg of STORM_SEGMENTS) {
    if (t < seg.endSec) {
      const duration = seg.endSec - seg.startSec;
      const progress = duration > 0 ? (t - seg.startSec) / duration : 1;
      const safeRadius = seg.startRadius + (seg.endRadius - seg.startRadius) * progress;
      return {
        phase: seg.phase,
        phaseLabel: seg.phaseLabel,
        centerX: ROYALE_CENTER,
        centerY: ROYALE_CENTER,
        safeRadius,
        damagePerSec: seg.damagePerSec,
        nextShrinkInSec: Math.max(0, seg.endSec - t),
      };
    }
  }

  const finalSeg = STORM_SEGMENTS[STORM_SEGMENTS.length - 1];
  return {
    phase: finalSeg.phase,
    phaseLabel: finalSeg.phaseLabel,
    centerX: ROYALE_CENTER,
    centerY: ROYALE_CENTER,
    safeRadius: 0,
    damagePerSec: finalSeg.damagePerSec,
    nextShrinkInSec: 0,
  };
}

export function isPointInBush(x: number, y: number): boolean {
  for (const bush of ROYALE_BUSHES) {
    const dx = x - bush.x;
    const dy = y - bush.y;
    if (dx * dx + dy * dy <= bush.radius * bush.radius) {
      return true;
    }
  }
  return false;
}

export function isPointOnIceLake(x: number, y: number): boolean {
  const lake = ROYALE_ZONES.slip_lake;
  const dx = x - lake.centerX;
  const dy = y - lake.centerY;
  return dx * dx + dy * dy <= lake.radius * lake.radius;
}

export function getZoneAtPoint(x: number, y: number): RoyaleZoneId | null {
  // Check core arena first since it is the central landmark
  const order: RoyaleZoneId[] = [
    'core_arena',
    'pine_woods',
    'ice_ruins',
    'slip_lake',
    'crystal_mine',
  ];
  for (const id of order) {
    const zone = ROYALE_ZONES[id];
    const dx = x - zone.centerX;
    const dy = y - zone.centerY;
    if (dx * dx + dy * dy <= zone.radius * zone.radius) {
      return id;
    }
  }
  return null;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function resolveCircleObstacles(
  x: number,
  y: number,
  radius: number,
): { x: number; y: number } {
  const minBound = radius;
  const maxBound = ROYALE_WORLD_SIZE - radius;
  let cx = clamp(x, minBound, maxBound);
  let cy = clamp(y, minBound, maxBound);

  for (let pass = 0; pass < 2; pass++) {
    for (const obs of ROYALE_OBSTACLES) {
      const closestX = clamp(cx, obs.x, obs.x + obs.w);
      const closestY = clamp(cy, obs.y, obs.y + obs.h);
      const dx = cx - closestX;
      const dy = cy - closestY;
      const distSq = dx * dx + dy * dy;

      if (distSq >= radius * radius) continue;

      if (distSq > 1e-6) {
        const dist = Math.sqrt(distSq);
        const push = radius - dist;
        cx += (dx / dist) * push;
        cy += (dy / dist) * push;
      } else {
        // Circle center is inside the AABB: push out along the shallowest axis
        const penLeft = cx - obs.x + radius;
        const penRight = obs.x + obs.w - cx + radius;
        const penTop = cy - obs.y + radius;
        const penBottom = obs.y + obs.h - cy + radius;
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);

        if (minPen === penLeft) cx = obs.x - radius;
        else if (minPen === penRight) cx = obs.x + obs.w + radius;
        else if (minPen === penTop) cy = obs.y - radius;
        else cy = obs.y + obs.h + radius;
      }
    }
    cx = clamp(cx, minBound, maxBound);
    cy = clamp(cy, minBound, maxBound);
  }

  return { x: cx, y: cy };
}

function segmentIntersectsAabb(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  let tMin = 0;
  let tMax = 1;

  if (Math.abs(dx) < 1e-8) {
    if (x1 < minX || x1 > maxX) return false;
  } else {
    const invDx = 1 / dx;
    let t1 = (minX - x1) * invDx;
    let t2 = (maxX - x1) * invDx;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dy) < 1e-8) {
    if (y1 < minY || y1 > maxY) return false;
  } else {
    const invDy = 1 / dy;
    let t1 = (minY - y1) * invDy;
    let t2 = (maxY - y1) * invDy;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return true;
}

export function segmentHitsObstacle(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
): boolean {
  for (const obs of ROYALE_OBSTACLES) {
    if (!obs.blocksProjectiles) continue;
    if (
      segmentIntersectsAabb(
        x1,
        y1,
        x2,
        y2,
        obs.x,
        obs.y,
        obs.x + obs.w,
        obs.y + obs.h,
      )
    ) {
      return true;
    }
  }
  return false;
}
