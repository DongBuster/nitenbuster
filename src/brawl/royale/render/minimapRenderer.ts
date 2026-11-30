import type { RoyaleClientViewState } from '../online/protocol';
import { BUSH_PROXIMITY_REVEAL_RADIUS } from '../sim/botBrain';
import {
  ROYALE_BUSHES,
  ROYALE_HEALING_SHRINE,
  ROYALE_OBSTACLES,
  ROYALE_WORLD_SIZE,
  ROYALE_ZONES,
  ROYALE_ZONE_IDS,
} from '../sim/mapLayout';
import type { RoyaleFighterEntity, RoyaleWorldState } from '../sim/types';

export type RoyaleRenderState = RoyaleWorldState | RoyaleClientViewState;

const RADAR_ENEMY_SIGHT_RADIUS = 680;

function isEnemyVisibleOnRadar(
  state: RoyaleRenderState,
  target: RoyaleFighterEntity,
  observer: RoyaleFighterEntity | null,
): boolean {
  if (!target.alive) return false;
  if (target.isMostWanted) return true;
  if (!observer) return true;

  const dx = target.x - observer.x;
  const dy = target.y - observer.y;
  const distSq = dx * dx + dy * dy;
  if (distSq > RADAR_ENEMY_SIGHT_RADIUS * RADAR_ENEMY_SIGHT_RADIUS) {
    return false;
  }

  if (!target.inBush) return true;
  if (state.elapsedSec < target.revealedUntil) return true;
  return distSq <= BUSH_PROXIMITY_REVEAL_RADIUS * BUSH_PROXIMITY_REVEAL_RADIUS;
}

function drawOctagonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (Math.PI / 8) + (i * Math.PI) / 4;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r, cy);
  ctx.closePath();
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = -Math.PI / 2 + (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outerR : innerR;
    const x = cx + Math.cos(angle) * rad;
    const y = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function drawMiniCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.moveTo(-5.5, 3.5);
  ctx.lineTo(-6.2, -2.8);
  ctx.lineTo(-2.4, 0.2);
  ctx.lineTo(0, -4.6);
  ctx.lineTo(2.4, 0.2);
  ctx.lineTo(6.2, -2.8);
  ctx.lineTo(5.5, 3.5);
  ctx.closePath();

  ctx.fillStyle = '#FACC15';
  ctx.fill();
  ctx.lineWidth = 1.1;
  ctx.strokeStyle = '#991B1B';
  ctx.stroke();

  // Crimson jewel dot in center
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, 1.1, 1.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Renders the 148x148 tactical radar minimap for PAWS Arena: Weapon Royale.
 * Compatible with both live host RoyaleWorldState and unpacked RoyaleClientViewState.
 */
export function renderRoyaleMinimap(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  localId: string,
  size: number,
  nowSec: number,
  observerId?: string | null,
): void {
  if (size <= 0) return;

  const scale = size / ROYALE_WORLD_SIZE;
  const toMap = (v: number): number => v * scale;

  ctx.save();

  // 1. Base arctic slate backdrop
  ctx.fillStyle = '#091322';
  ctx.fillRect(0, 0, size, size);

  // Subtle tactical grid (4x4)
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.1)';
  ctx.lineWidth = 1;
  const step = size / 4;
  ctx.beginPath();
  for (let i = 1; i < 4; i++) {
    const pos = Math.round(step * i) + 0.5;
    ctx.moveTo(pos, 0);
    ctx.lineTo(pos, size);
    ctx.moveTo(0, pos);
    ctx.lineTo(size, pos);
  }
  ctx.stroke();

  // 2. Five themed tactical zones
  for (const zoneId of ROYALE_ZONE_IDS) {
    const zone = ROYALE_ZONES[zoneId];
    const zx = toMap(zone.centerX);
    const zy = toMap(zone.centerY);
    const zr = toMap(zone.radius);

    ctx.save();
    if (zoneId === 'core_arena') {
      drawOctagonPath(ctx, zx, zy, zr);
    } else {
      ctx.beginPath();
      ctx.arc(zx, zy, zr, 0, Math.PI * 2);
    }

    ctx.fillStyle = zone.groundColor;
    ctx.globalAlpha = 0.82;
    ctx.fill();

    ctx.globalAlpha = 0.36;
    ctx.strokeStyle = zone.accentColor;
    ctx.lineWidth = zoneId === 'core_arena' ? 1.5 : 1;
    ctx.stroke();
    ctx.restore();
  }

  // 3. Subtle stealth bush dots
  ctx.fillStyle = 'rgba(34, 197, 94, 0.28)';
  for (const bush of ROYALE_BUSHES) {
    ctx.beginPath();
    ctx.arc(
      toMap(bush.x),
      toMap(bush.y),
      Math.max(1.8, toMap(bush.radius)),
      0,
      Math.PI * 2,
    );
    ctx.fill();
  }

  // 4. Obstacle silhouettes
  for (const obs of ROYALE_OBSTACLES) {
    ctx.fillStyle =
      obs.kind === 'tree'
        ? 'rgba(20, 83, 45, 0.78)'
        : obs.kind === 'rock'
          ? 'rgba(120, 53, 15, 0.72)'
          : 'rgba(148, 163, 184, 0.58)';
    ctx.fillRect(
      toMap(obs.x),
      toMap(obs.y),
      Math.max(2, toMap(obs.w)),
      Math.max(2, toMap(obs.h)),
    );
  }

  // 5. Healing Shrine cross icon (Frozen Slip Lake)
  const shrineX = toMap(ROYALE_HEALING_SHRINE.x);
  const shrineY = toMap(ROYALE_HEALING_SHRINE.y);
  const shrineReady = state.shrineCooldownLeftSec <= 0;
  ctx.save();
  ctx.beginPath();
  ctx.arc(shrineX, shrineY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = shrineReady
    ? 'rgba(16, 185, 129, 0.28)'
    : 'rgba(100, 116, 139, 0.22)';
  ctx.fill();
  ctx.strokeStyle = shrineReady ? '#34D399' : '#64748B';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(shrineX - 2.6, shrineY);
  ctx.lineTo(shrineX + 2.6, shrineY);
  ctx.moveTo(shrineX, shrineY - 2.6);
  ctx.lineTo(shrineX, shrineY + 2.6);
  ctx.stroke();
  ctx.restore();

  // 6. Blizzard Storm Ring overlay + dashed cyan border
  const stormCx = toMap(state.storm.centerX);
  const stormCy = toMap(state.storm.centerY);
  const stormR = Math.max(0, toMap(state.storm.safeRadius));

  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, size, size);
  if (stormR > 0.5) {
    ctx.arc(stormCx, stormCy, stormR, 0, Math.PI * 2, true);
  }
  ctx.fillStyle = 'rgba(14, 38, 72, 0.56)';
  ctx.fill('evenodd');

  if (stormR > 0.5) {
    ctx.beginPath();
    ctx.arc(stormCx, stormCy, stormR, 0, Math.PI * 2);
    ctx.setLineDash([4, 3]);
    ctx.lineDashOffset = -(nowSec * 12) % 7;
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.restore();

  // 7. Supply Chests (golden diamonds / pulsing gold star for Golden Chests)
  for (const chest of state.chests) {
    if (!chest.active || chest.opened) continue;
    const cx = toMap(chest.x);
    const cy = toMap(chest.y);

    if (chest.tier === 'golden') {
      const pulse = 1 + Math.sin(nowSec * 6.5) * 0.22;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5 * pulse, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.fill();

      drawFourPointStar(ctx, cx, cy, 4.8 * pulse, 2.0 * pulse);
      ctx.fillStyle = '#FDE047';
      ctx.fill();
      ctx.strokeStyle = '#B45309';
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      drawDiamond(ctx, cx, cy, 3.1);
      ctx.fillStyle = '#FBBF24';
      ctx.fill();
      ctx.strokeStyle = '#78350F';
      ctx.lineWidth = 0.7;
      ctx.stroke();
      ctx.restore();
    }
  }

  // 8. Fighters (visible enemies + observer/local player + always-visible Most Wanted)
  const localFighter =
    state.fighters.find((f) => f.id === localId && f.alive) ?? null;
  const observer =
    localFighter ??
    (observerId
      ? (state.fighters.find((f) => f.id === observerId && f.alive) ?? null)
      : null) ??
    (state.fighters.find((f) => f.alive) ?? null);

  const trackedId = observer?.id ?? localId;
  let mostWantedFighter: RoyaleFighterEntity | null = null;

  for (const fighter of state.fighters) {
    if (!fighter.alive) continue;
    if (fighter.id === state.mostWantedId || fighter.isMostWanted) {
      mostWantedFighter = fighter;
      if (fighter.id !== trackedId) continue;
    }
    if (fighter.id === trackedId) continue;

    if (!isEnemyVisibleOnRadar(state, fighter, observer)) continue;

    const fx = toMap(fighter.x);
    const fy = toMap(fighter.y);
    ctx.beginPath();
    ctx.arc(fx, fy, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = '#FB923C';
    ctx.fill();
    ctx.lineWidth = 0.8;
    ctx.strokeStyle = '#0F172A';
    ctx.stroke();
  }

  // Observer (local or spectated fighter) bright cyan-white directional arrow
  if (observer && observer.alive) {
    const lx = toMap(observer.x);
    const ly = toMap(observer.y);

    // Subtle radar sight circle
    ctx.beginPath();
    ctx.arc(lx, ly, toMap(RADAR_ENEMY_SIGHT_RADIUS), 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.14)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(observer.aimAngle);

    ctx.beginPath();
    ctx.moveTo(5.6, 0);
    ctx.lineTo(-3.8, -3.6);
    ctx.lineTo(-1.8, 0);
    ctx.lineTo(-3.8, 3.6);
    ctx.closePath();

    ctx.fillStyle = '#F0F9FF';
    ctx.fill();
    ctx.strokeStyle = '#0284C7';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }

  // 9. Most Wanted (always visible anywhere on map with pulsing crimson crown + expanding sonar)
  if (mostWantedFighter && mostWantedFighter.alive) {
    const mx = toMap(mostWantedFighter.x);
    const my = toMap(mostWantedFighter.y);

    // Dual staggered expanding crimson sonar rings
    for (let wave = 0; wave < 2; wave++) {
      const phase = (nowSec * 0.9 + wave * 0.5) % 1;
      const ringR = 5 + phase * 18;
      const alpha = (1 - phase) * 0.78;
      ctx.beginPath();
      ctx.arc(mx, my, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(239, 68, 68, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Pulsing crimson beacon disc
    const pulse = 1 + Math.sin(nowSec * 7.5) * 0.18;
    ctx.beginPath();
    ctx.arc(mx, my, 7.2 * pulse, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(220, 38, 38, 0.42)';
    ctx.fill();

    drawMiniCrown(ctx, mx, my, 0.95 * pulse);
  }

  // Crisp outer frame inner stroke
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1;
  ctx.strokeRect(0.5, 0.5, size - 1, size - 1);

  ctx.restore();
}
