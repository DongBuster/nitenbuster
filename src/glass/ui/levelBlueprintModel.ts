import type { CourseDef, PlatformDef } from '../sim/types.ts';

export const BLUEPRINT_WIDTH = 120;
export const BLUEPRINT_HEIGHT = 68;

const PAD_X = 8;
const PAD_TOP = 8;
const PAD_BOTTOM = 7;

export type BlueprintConveyorDir = 'fwd' | 'rev' | 'left' | 'right';

export interface BlueprintPlatformRect {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly elevationTier: 0 | 1 | 2;
  readonly topY: number;
  readonly surface: 'wood' | 'ice';
  readonly fragile: boolean;
  readonly conveyorDir: BlueprintConveyorDir | null;
}

export interface BlueprintMover {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly axis: 'x' | 'y' | 'z';
  readonly trackX1: number;
  readonly trackY1: number;
  readonly trackX2: number;
  readonly trackY2: number;
}

export type BlueprintHazardKind =
  | 'lowGap'
  | 'highWall'
  | 'tiltGate'
  | 'slidingX'
  | 'pistonY'
  | 'pendulum'
  | 'spinner'
  | 'wind';

export interface BlueprintHazard {
  readonly id: string;
  readonly kind: BlueprintHazardKind;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly dirX?: number;
}

export interface BlueprintCourseModel {
  readonly width: number;
  readonly height: number;
  readonly maxElevationM: number;
  readonly platforms: readonly BlueprintPlatformRect[];
  readonly movers: readonly BlueprintMover[];
  readonly hazards: readonly BlueprintHazard[];
  readonly p1Start: { readonly x: number; readonly y: number };
  readonly p2Start: { readonly x: number; readonly y: number };
  readonly finishLine: { readonly x1: number; readonly x2: number; readonly y: number };
  readonly routePolyline: string;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function resolveConveyorDir(p: PlatformDef): BlueprintConveyorDir | null {
  const vz = p.conveyorVz ?? 0;
  const vx = p.conveyorVx ?? 0;
  if (Math.abs(vz) >= Math.abs(vx)) {
    if (vz > 0.25) return 'fwd';
    if (vz < -0.25) return 'rev';
  }
  if (vx > 0.25) return 'right';
  if (vx < -0.25) return 'left';
  return null;
}

function resolveElevationTier(topY: number): 0 | 1 | 2 {
  if (topY > 2.6) return 2;
  if (topY > 0.5) return 1;
  return 0;
}

function buildRoutePolyline(
  course: CourseDef,
  projectX: (worldX: number) => number,
  projectZ: (worldZ: number) => number,
): string {
  // Sort platforms by Z midpoint and collapse overlapping Z pairs (e.g. twinRails)
  // onto their averaged X center so the route spine glides straight between twin rails
  // while sweeping across single S/L curved corridors.
  const sorted = [...course.platforms].sort(
    (a, b) => (a.box.minZ + a.box.maxZ) * 0.5 - (b.box.minZ + b.box.maxZ) * 0.5,
  );
  interface SpineCluster {
    minZ: number;
    maxZ: number;
    sumX: number;
    count: number;
  }
  const clusters: SpineCluster[] = [];
  for (const p of sorted) {
    const midX = (p.box.minX + p.box.maxX) * 0.5;
    const prev = clusters[clusters.length - 1];
    if (prev) {
      const overlap = Math.min(prev.maxZ, p.box.maxZ) - Math.max(prev.minZ, p.box.minZ);
      const minSpan = Math.min(prev.maxZ - prev.minZ, p.box.maxZ - p.box.minZ);
      if (minSpan > 0 && overlap / minSpan > 0.55) {
        prev.maxZ = Math.max(prev.maxZ, p.box.maxZ);
        prev.sumX += midX;
        prev.count += 1;
        continue;
      }
    }
    clusters.push({ minZ: p.box.minZ, maxZ: p.box.maxZ, sumX: midX, count: 1 });
  }

  const cp0 = course.checkpoints[0];
  const startWorldX = cp0 ? (cp0.p1Spawn.x + cp0.p2Spawn.x) * 0.5 : 0;
  const startWorldZ = cp0 ? cp0.p1Spawn.z : 1.5;

  const pts: Array<{ x: number; y: number }> = [
    { x: projectX(startWorldX), y: projectZ(startWorldZ) },
  ];
  for (const c of clusters) {
    const midZ = (c.minZ + c.maxZ) * 0.5;
    if (midZ > startWorldZ + 1 && midZ < course.finishZ - 1) {
      pts.push({
        x: projectX(c.sumX / c.count),
        y: projectZ(midZ),
      });
    }
  }
  pts.push({ x: projectX(0), y: projectZ(course.finishZ) });

  return pts.map((pt) => `${round2(pt.x)},${round2(pt.y)}`).join(' ');
}

/** Projects any 3D Glass Carry `CourseDef` into a normalized top-down (`120x68`) mini-blueprint model. */
export function projectCourseToBlueprint(course: CourseDef): BlueprintCourseModel {
  let maxAbsX = 8.4;
  let minZ = -1.5;
  let maxZ = Math.max(course.finishZ + 4, 20);
  let maxElevationM = 0;

  for (const p of course.platforms) {
    maxAbsX = Math.max(maxAbsX, Math.abs(p.box.minX), Math.abs(p.box.maxX));
    minZ = Math.min(minZ, p.box.minZ);
    maxZ = Math.max(maxZ, p.box.maxZ);
    maxElevationM = Math.max(maxElevationM, p.box.maxY);
  }
  for (const mp of course.movingPlatforms) {
    const spanX = mp.axis === 'x' ? mp.amplitude : 0;
    const spanZ = mp.axis === 'z' ? mp.amplitude : 0;
    const spanY = mp.axis === 'y' ? mp.amplitude : 0;
    maxAbsX = Math.max(
      maxAbsX,
      Math.abs(mp.baseBox.minX - spanX),
      Math.abs(mp.baseBox.maxX + spanX),
    );
    minZ = Math.min(minZ, mp.baseBox.minZ - spanZ);
    maxZ = Math.max(maxZ, mp.baseBox.maxZ + spanZ);
    maxElevationM = Math.max(maxElevationM, mp.baseBox.maxY + spanY);
  }

  const halfWorldX = maxAbsX + 0.8;
  const usableWidth = BLUEPRINT_WIDTH - PAD_X * 2;
  const scaleX = usableWidth / (halfWorldX * 2);
  const centerSvgX = BLUEPRINT_WIDTH * 0.5;

  const usableHeight = BLUEPRINT_HEIGHT - PAD_TOP - PAD_BOTTOM;
  const zSpan = Math.max(10, maxZ - minZ);

  const projectX = (wx: number): number =>
    clamp(centerSvgX + wx * scaleX, 0, BLUEPRINT_WIDTH);

  // World +Z climbs upward from bottom (`BLUEPRINT_HEIGHT - PAD_BOTTOM`) toward top (`PAD_TOP`)
  const projectZ = (wz: number): number =>
    clamp(
      BLUEPRINT_HEIGHT - PAD_BOTTOM - ((wz - minZ) / zSpan) * usableHeight,
      PAD_TOP * 0.5,
      BLUEPRINT_HEIGHT - 2,
    );

  const platforms: BlueprintPlatformRect[] = course.platforms.map((p) => {
    const x1 = projectX(p.box.minX);
    const x2 = projectX(p.box.maxX);
    const yTop = projectZ(p.box.maxZ);
    const yBot = projectZ(p.box.minZ);
    const width = Math.max(2.6, x2 - x1);
    const height = Math.max(2.4, yBot - yTop);
    const clampedX = clamp(x1, 0, BLUEPRINT_WIDTH - width);
    const clampedY = clamp(yTop, 0, BLUEPRINT_HEIGHT - height);
    return {
      id: p.id,
      x: round2(clampedX),
      y: round2(clampedY),
      width: round2(width),
      height: round2(height),
      elevationTier: resolveElevationTier(p.box.maxY),
      topY: round2(p.box.maxY),
      surface: p.surface === 'ice' ? 'ice' : 'wood',
      fragile: Boolean(p.fragile),
      conveyorDir: resolveConveyorDir(p),
    };
  });

  const movers: BlueprintMover[] = course.movingPlatforms.map((mp) => {
    const x1 = projectX(mp.baseBox.minX);
    const x2 = projectX(mp.baseBox.maxX);
    const yTop = projectZ(mp.baseBox.maxZ);
    const yBot = projectZ(mp.baseBox.minZ);
    const width = Math.max(3.2, x2 - x1);
    const height = Math.max(3.0, yBot - yTop);
    const midX = (x1 + x2) * 0.5;
    const midY = (yTop + yBot) * 0.5;

    let trackX1 = midX;
    let trackY1 = midY;
    let trackX2 = midX;
    let trackY2 = midY;
    if (mp.axis === 'x') {
      trackX1 = projectX((mp.baseBox.minX + mp.baseBox.maxX) * 0.5 - mp.amplitude);
      trackX2 = projectX((mp.baseBox.minX + mp.baseBox.maxX) * 0.5 + mp.amplitude);
    } else if (mp.axis === 'z') {
      trackY1 = projectZ(mp.baseBox.maxZ + mp.amplitude);
      trackY2 = projectZ(mp.baseBox.minZ - mp.amplitude);
    } else {
      trackY1 = yTop + 0.5;
      trackY2 = yBot - 0.5;
    }

    return {
      id: mp.id,
      x: round2(clamp(x1, 0, BLUEPRINT_WIDTH - width)),
      y: round2(clamp(yTop, 0, BLUEPRINT_HEIGHT - height)),
      width: round2(width),
      height: round2(height),
      axis: mp.axis,
      trackX1: round2(trackX1),
      trackY1: round2(trackY1),
      trackX2: round2(trackX2),
      trackY2: round2(trackY2),
    };
  });

  const hazards: BlueprintHazard[] = [];
  for (const b of course.barriers) {
    const x1 = projectX(b.box.minX);
    const x2 = projectX(b.box.maxX);
    const yTop = projectZ(b.box.maxZ);
    const yBot = projectZ(b.box.minZ);
    const kind: BlueprintHazardKind =
      b.moveAxis === 'x'
        ? 'slidingX'
        : b.moveAxis === 'y'
          ? 'pistonY'
          : !b.blocksPlayers && b.kind === 'lowGap'
            ? 'tiltGate'
            : b.kind === 'lowGap'
              ? 'lowGap'
              : 'highWall';
    const w = Math.max(2.2, x2 - x1);
    const h = Math.max(1.8, yBot - yTop);
    hazards.push({
      id: b.id,
      kind,
      x: round2(clamp(x1, 0, BLUEPRINT_WIDTH - w)),
      y: round2(clamp(yTop, 0, BLUEPRINT_HEIGHT - h)),
      width: round2(w),
      height: round2(h),
    });
  }
  for (const w of course.windZones) {
    const x1 = projectX(w.box.minX);
    const x2 = projectX(w.box.maxX);
    const yTop = projectZ(w.box.maxZ);
    const yBot = projectZ(w.box.minZ);
    hazards.push({
      id: w.id,
      kind: 'wind',
      x: round2(x1),
      y: round2(yTop),
      width: round2(Math.max(4, x2 - x1)),
      height: round2(Math.max(3, yBot - yTop)),
      dirX: Math.sign(w.forceX) || 1,
    });
  }
  for (const p of course.pendulums) {
    const cx = projectX(p.pivotX);
    const cy = projectZ(p.pivotZ);
    hazards.push({
      id: p.id,
      kind: 'pendulum',
      x: round2(cx),
      y: round2(cy),
      width: 4,
      height: 4,
    });
  }
  for (const s of course.spinners) {
    const cx = projectX(s.centerX);
    const cy = projectZ(s.centerZ);
    hazards.push({
      id: s.id,
      kind: 'spinner',
      x: round2(cx),
      y: round2(cy),
      width: 5,
      height: 5,
    });
  }

  const cp0 = course.checkpoints[0];
  const p1World = cp0?.p1Spawn ?? { x: -1.6, y: 0, z: 1.5 };
  const p2World = cp0?.p2Spawn ?? { x: 1.6, y: 0, z: 1.5 };
  const finishY = round2(projectZ(course.finishZ));
  const finishPlat = course.platforms.find(
    (p) => p.box.minZ <= course.finishZ && p.box.maxZ >= course.finishZ,
  );
  const finMinX = finishPlat ? finishPlat.box.minX : -4.8;
  const finMaxX = finishPlat ? finishPlat.box.maxX : 4.8;

  return {
    width: BLUEPRINT_WIDTH,
    height: BLUEPRINT_HEIGHT,
    maxElevationM: round2(maxElevationM),
    platforms,
    movers,
    hazards,
    p1Start: { x: round2(projectX(p1World.x)), y: round2(projectZ(p1World.z)) },
    p2Start: { x: round2(projectX(p2World.x)), y: round2(projectZ(p2World.z)) },
    finishLine: {
      x1: round2(projectX(finMinX)),
      x2: round2(projectX(finMaxX)),
      y: finishY,
    },
    routePolyline: buildRoutePolyline(course, projectX, projectZ),
  };
}
