import { ROYALE_WORLD_SIZE } from '../sim/mapLayout.ts';
import type { RoyaleProjectile } from '../sim/types.ts';
import {
  ROYALE_INTERPOLATION_DELAY_MS,
  type RoyaleClientFighter,
  type RoyaleClientViewState,
} from './protocol.ts';

interface TimedRoyaleSnapshot {
  snapshot: RoyaleClientViewState;
  receivedAtMs: number;
}

const MAX_BUFFER_ENTRIES = 10;
const MAX_EXTRAPOLATION_MS = 120;
const TELEPORT_SNAP_DISTANCE = 600;

function safeNumber(value: number, fallback: number): number {
  return Number.isFinite(value) ? value : fallback;
}

function clamp(value: number, min: number, max: number): number {
  const safe = safeNumber(value, min);
  return Math.max(min, Math.min(max, safe));
}

function lerp(a: number, b: number, t: number): number {
  const sa = safeNumber(a, 0);
  const sb = safeNumber(b, sa);
  const st = clamp(t, 0, 1);
  return sa + (sb - sa) * st;
}

export function lerpAngle(a: number, b: number, t: number): number {
  const sa = safeNumber(a, 0);
  const sb = safeNumber(b, sa);
  const st = clamp(t, 0, 1);
  let delta = (sb - sa) % (Math.PI * 2);
  if (delta > Math.PI) delta -= Math.PI * 2;
  if (delta < -Math.PI) delta += Math.PI * 2;
  let result = sa + delta * st;
  while (result > Math.PI) result -= Math.PI * 2;
  while (result <= -Math.PI) result += Math.PI * 2;
  return result;
}

function interpolateFighter(
  a: RoyaleClientFighter | undefined,
  b: RoyaleClientFighter,
  t: number,
): RoyaleClientFighter {
  if (!a || !a.alive || !b.alive) {
    return { ...b };
  }

  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (!Number.isFinite(dist) || dist > TELEPORT_SNAP_DISTANCE) {
    return { ...b };
  }

  return {
    ...b,
    x: clamp(lerp(a.x, b.x, t), 0, ROYALE_WORLD_SIZE),
    y: clamp(lerp(a.y, b.y, t), 0, ROYALE_WORLD_SIZE),
    vx: lerp(a.vx, b.vx, t),
    vy: lerp(a.vy, b.vy, t),
    aimAngle: lerpAngle(a.aimAngle, b.aimAngle, t),
    hp: lerp(a.hp, b.hp, t),
    shield: lerp(a.shield, b.shield, t),
  };
}

function extrapolateFighter(
  f: RoyaleClientFighter,
  extrapSec: number,
): RoyaleClientFighter {
  if (!f.alive || extrapSec <= 0) {
    return { ...f };
  }
  const vx = safeNumber(f.vx, 0);
  const vy = safeNumber(f.vy, 0);
  return {
    ...f,
    x: clamp(safeNumber(f.x, 0) + vx * extrapSec, 0, ROYALE_WORLD_SIZE),
    y: clamp(safeNumber(f.y, 0) + vy * extrapSec, 0, ROYALE_WORLD_SIZE),
  };
}

function interpolateProjectile(
  a: RoyaleProjectile | undefined,
  b: RoyaleProjectile,
  t: number,
): RoyaleProjectile {
  if (!a) return { ...b };
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  if (!Number.isFinite(dist) || dist > TELEPORT_SNAP_DISTANCE) {
    return { ...b };
  }
  return {
    ...b,
    x: clamp(lerp(a.x, b.x, t), 0, ROYALE_WORLD_SIZE),
    y: clamp(lerp(a.y, b.y, t), 0, ROYALE_WORLD_SIZE),
  };
}

function extrapolateProjectile(
  p: RoyaleProjectile,
  extrapSec: number,
): RoyaleProjectile {
  if (extrapSec <= 0) return { ...p };
  const vx = safeNumber(p.vx, 0);
  const vy = safeNumber(p.vy, 0);
  return {
    ...p,
    x: clamp(safeNumber(p.x, 0) + vx * extrapSec, 0, ROYALE_WORLD_SIZE),
    y: clamp(safeNumber(p.y, 0) + vy * extrapSec, 0, ROYALE_WORLD_SIZE),
  };
}

export class RoyaleSnapshotInterpolator {
  private buffer: TimedRoyaleSnapshot[] = [];

  push(snapshot: RoyaleClientViewState, receivedAtMs: number): void {
    if (!Number.isFinite(receivedAtMs)) return;

    const last = this.buffer[this.buffer.length - 1];
    if (last && snapshot.tick <= last.snapshot.tick) {
      return;
    }

    const monotonicReceivedAt = last
      ? Math.max(receivedAtMs, last.receivedAtMs)
      : receivedAtMs;

    this.buffer.push({
      snapshot,
      receivedAtMs: monotonicReceivedAt,
    });

    if (this.buffer.length > MAX_BUFFER_ENTRIES) {
      this.buffer.splice(0, this.buffer.length - MAX_BUFFER_ENTRIES);
    }
  }

  sample(nowMs: number): RoyaleClientViewState | null {
    if (this.buffer.length === 0) return null;
    if (!Number.isFinite(nowMs)) {
      return this.buffer[this.buffer.length - 1].snapshot;
    }

    const renderTime = nowMs - ROYALE_INTERPOLATION_DELAY_MS;
    const earliest = this.buffer[0];
    const latest = this.buffer[this.buffer.length - 1];

    if (renderTime <= earliest.receivedAtMs) {
      return earliest.snapshot;
    }

    if (renderTime >= latest.receivedAtMs) {
      const extrapMs = clamp(
        renderTime - latest.receivedAtMs,
        0,
        MAX_EXTRAPOLATION_MS,
      );
      if (extrapMs <= 0) {
        return latest.snapshot;
      }
      const extrapSec = extrapMs / 1000;
      return {
        ...latest.snapshot,
        elapsedSec: safeNumber(latest.snapshot.elapsedSec, 0) + extrapSec,
        fighters: latest.snapshot.fighters.map((f) =>
          extrapolateFighter(f, extrapSec),
        ),
        projectiles: latest.snapshot.projectiles.map((p) =>
          extrapolateProjectile(p, extrapSec),
        ),
      };
    }

    let lower = earliest;
    let upper = latest;
    for (let i = 0; i < this.buffer.length - 1; i++) {
      const a = this.buffer[i];
      const b = this.buffer[i + 1];
      if (renderTime >= a.receivedAtMs && renderTime <= b.receivedAtMs) {
        lower = a;
        upper = b;
        break;
      }
    }

    const span = upper.receivedAtMs - lower.receivedAtMs;
    const t = span > 0 ? clamp((renderTime - lower.receivedAtMs) / span, 0, 1) : 1;

    const lowerFightersById = new Map<string, RoyaleClientFighter>();
    for (const f of lower.snapshot.fighters) {
      lowerFightersById.set(f.id, f);
    }

    const lowerProjsById = new Map<string, RoyaleProjectile>();
    for (const p of lower.snapshot.projectiles) {
      lowerProjsById.set(p.id, p);
    }

    return {
      ...upper.snapshot,
      elapsedSec: lerp(lower.snapshot.elapsedSec, upper.snapshot.elapsedSec, t),
      storm: {
        ...upper.snapshot.storm,
        safeRadius: lerp(
          lower.snapshot.storm.safeRadius,
          upper.snapshot.storm.safeRadius,
          t,
        ),
      },
      fighters: upper.snapshot.fighters.map((f) =>
        interpolateFighter(lowerFightersById.get(f.id), f, t),
      ),
      projectiles: upper.snapshot.projectiles.map((p) =>
        interpolateProjectile(lowerProjsById.get(p.id), p, t),
      ),
    };
  }

  reset(): void {
    this.buffer = [];
  }
}
