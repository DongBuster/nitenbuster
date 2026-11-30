import { getAnimalAvatarTheme } from '../../../components/animalAvatarMeta';
import type { AnimalId } from '../../../engine/types';
import { BUSH_PROXIMITY_REVEAL_RADIUS } from '../sim/botBrain';
import { ROYALE_COMBOS, ROYALE_WEAPONS } from '../sim/catalog';
import {
  ROYALE_BUSHES,
  ROYALE_HEALING_SHRINE,
  ROYALE_OBSTACLES,
  ROYALE_WORLD_SIZE,
  ROYALE_ZONES,
} from '../sim/mapLayout';
import type {
  RoyaleBush,
  RoyaleChest,
  RoyaleDecoy,
  RoyaleFighterEntity,
  RoyaleObstacle,
  RoyaleProjectile,
  RoyaleVisualFx,
  RoyaleWeaponId,
  RoyaleXpOrb,
  RoyaleZoneHazard,
} from '../sim/types';
import type { RoyaleRenderState } from './minimapRenderer';

export type { RoyaleRenderState };

export interface RoyaleCameraState {
  x: number;
  y: number;
  shake: number;
}

interface ViewBounds {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

interface DrawableItem {
  sortY: number;
  draw: () => void;
}

const CULL_PADDING = 220;
const PIXELS_PER_METER = 16;

function isCircleInView(
  x: number,
  y: number,
  r: number,
  v: ViewBounds,
): boolean {
  return (
    x + r >= v.minX &&
    x - r <= v.maxX &&
    y + r >= v.minY &&
    y - r <= v.maxY
  );
}

function isRectInView(
  x: number,
  y: number,
  w: number,
  h: number,
  wallHeight: number,
  v: ViewBounds,
): boolean {
  return (
    x + w >= v.minX &&
    x <= v.maxX &&
    y + h >= v.minY &&
    y - wallHeight <= v.maxY
  );
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const cr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + cr, y);
  ctx.lineTo(x + w - cr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + cr);
  ctx.lineTo(x + w, y + h - cr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - cr, y + h);
  ctx.lineTo(x + cr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - cr);
  ctx.lineTo(x, y + cr);
  ctx.quadraticCurveTo(x, y, x + cr, y);
  ctx.closePath();
}

function drawOctagonPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = Math.PI / 8 + (i * Math.PI) / 4;
    const x = cx + Math.cos(angle) * r;
    const y = cy + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function isFighterVisibleForRender(
  state: RoyaleRenderState,
  target: RoyaleFighterEntity,
  observer: RoyaleFighterEntity | null,
): boolean {
  if (!target.alive) return false;
  if (observer && target.id === observer.id) return true;
  if (!target.inBush) return true;
  if (target.isMostWanted || target.id === state.mostWantedId) return true;
  if (state.elapsedSec < target.revealedUntil) return true;
  if (!observer) return true;

  const dx = target.x - observer.x;
  const dy = target.y - observer.y;
  return dx * dx + dy * dy <= BUSH_PROXIMITY_REVEAL_RADIUS * BUSH_PROXIMITY_REVEAL_RADIUS;
}

// ── 1. Ground, 5 Zones & Healing Shrine ──────────────────────────────────

function drawWorldGround(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  view: ViewBounds,
  nowSec: number,
): void {
  // Base winter tundra fill
  ctx.fillStyle = '#0F1B2D';
  ctx.fillRect(view.minX, view.minY, view.maxX - view.minX, view.maxY - view.minY);

  // Playable 2800x2800 snowfield surface
  const fieldMinX = Math.max(0, view.minX);
  const fieldMinY = Math.max(0, view.minY);
  const fieldMaxX = Math.min(ROYALE_WORLD_SIZE, view.maxX);
  const fieldMaxY = Math.min(ROYALE_WORLD_SIZE, view.maxY);

  if (fieldMaxX > fieldMinX && fieldMaxY > fieldMinY) {
    ctx.fillStyle = '#182A3E';
    ctx.fillRect(
      fieldMinX,
      fieldMinY,
      fieldMaxX - fieldMinX,
      fieldMaxY - fieldMinY,
    );

    // Subtle procedural tile/snow grid (100px cells)
    const gridSize = 100;
    const startX = Math.floor(fieldMinX / gridSize) * gridSize;
    const startY = Math.floor(fieldMinY / gridSize) * gridSize;
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.055)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = startX; x <= fieldMaxX; x += gridSize) {
      ctx.moveTo(x, fieldMinY);
      ctx.lineTo(x, fieldMaxY);
    }
    for (let y = startY; y <= fieldMaxY; y += gridSize) {
      ctx.moveTo(fieldMinX, y);
      ctx.lineTo(fieldMaxX, y);
    }
    ctx.stroke();

    // Subtle snow drift flecks (deterministic by tile coords)
    ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
    for (let gx = startX; gx < fieldMaxX; gx += gridSize) {
      for (let gy = startY; gy < fieldMaxY; gy += gridSize) {
        const hash = ((gx * 73856093) ^ (gy * 19349663)) >>> 0;
        const fx = gx + (hash % 84) + 8;
        const fy = gy + ((hash >>> 8) % 84) + 8;
        const r = 1.5 + (hash % 3);
        ctx.beginPath();
        ctx.ellipse(fx, fy, r * 2.2, r * 0.9, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Zone A: Pine Stealth Woods (Top-Left)
  const pine = ROYALE_ZONES.pine_woods;
  if (isCircleInView(pine.centerX, pine.centerY, pine.radius + 40, view)) {
    const grad = ctx.createRadialGradient(
      pine.centerX,
      pine.centerY,
      60,
      pine.centerX,
      pine.centerY,
      pine.radius,
    );
    grad.addColorStop(0, '#14332A');
    grad.addColorStop(0.72, '#132B27');
    grad.addColorStop(1, 'rgba(24, 42, 62, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pine.centerX, pine.centerY, pine.radius, 0, Math.PI * 2);
    ctx.fill();

    // Forest floor moss & snow rings
    ctx.strokeStyle = 'rgba(34, 197, 94, 0.16)';
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 10]);
    ctx.beginPath();
    ctx.arc(pine.centerX, pine.centerY, pine.radius - 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Zone B: Ancient Ice Ruins (Top-Right)
  const ruins = ROYALE_ZONES.ice_ruins;
  if (isCircleInView(ruins.centerX, ruins.centerY, ruins.radius + 40, view)) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(ruins.centerX, ruins.centerY, ruins.radius, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(
      ruins.centerX,
      ruins.centerY,
      40,
      ruins.centerX,
      ruins.centerY,
      ruins.radius,
    );
    grad.addColorStop(0, '#26364D');
    grad.addColorStop(0.8, '#1E2C41');
    grad.addColorStop(1, '#182A3E');
    ctx.fillStyle = grad;
    ctx.fillRect(
      ruins.centerX - ruins.radius,
      ruins.centerY - ruins.radius,
      ruins.radius * 2,
      ruins.radius * 2,
    );

    // Frosted stone flagstone slabs
    const tileW = 72;
    const tileH = 54;
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    const rx0 = ruins.centerX - ruins.radius;
    const ry0 = ruins.centerY - ruins.radius;
    for (let row = 0; row * tileH <= ruins.radius * 2; row++) {
      const y = ry0 + row * tileH;
      const offset = (row % 2) * (tileW * 0.5);
      for (let col = -1; col * tileW <= ruins.radius * 2 + tileW; col++) {
        const x = rx0 + col * tileW + offset;
        ctx.strokeRect(x + 2, y + 2, tileW - 4, tileH - 4);
      }
    }
    ctx.restore();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(ruins.centerX, ruins.centerY, ruins.radius - 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Zone C: Frozen Slip Lake (Bottom-Left)
  const lake = ROYALE_ZONES.slip_lake;
  if (isCircleInView(lake.centerX, lake.centerY, lake.radius + 40, view)) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(lake.centerX, lake.centerY, lake.radius, 0, Math.PI * 2);
    ctx.clip();

    const lakeGrad = ctx.createLinearGradient(
      lake.centerX - lake.radius,
      lake.centerY - lake.radius,
      lake.centerX + lake.radius,
      lake.centerY + lake.radius,
    );
    lakeGrad.addColorStop(0, '#0C4A6E');
    lakeGrad.addColorStop(0.5, '#0E5A7A');
    lakeGrad.addColorStop(1, '#0B3A53');
    ctx.fillStyle = lakeGrad;
    ctx.fillRect(
      lake.centerX - lake.radius,
      lake.centerY - lake.radius,
      lake.radius * 2,
      lake.radius * 2,
    );

    // Glossy diagonal ice reflections
    ctx.fillStyle = 'rgba(186, 230, 253, 0.11)';
    ctx.beginPath();
    ctx.moveTo(lake.centerX - 380, lake.centerY - 460);
    ctx.lineTo(lake.centerX - 240, lake.centerY - 460);
    ctx.lineTo(lake.centerX + 320, lake.centerY + 460);
    ctx.lineTo(lake.centerX + 180, lake.centerY + 460);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(224, 242, 254, 0.08)';
    ctx.beginPath();
    ctx.moveTo(lake.centerX - 80, lake.centerY - 480);
    ctx.lineTo(lake.centerX - 20, lake.centerY - 480);
    ctx.lineTo(lake.centerX + 460, lake.centerY + 380);
    ctx.lineTo(lake.centerX + 400, lake.centerY + 380);
    ctx.closePath();
    ctx.fill();

    // Specular ice fracture lines
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.25)';
    ctx.lineWidth = 1.6;
    const cracks: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
      [-210, -140, -110, -80, -30, -135],
      [90, -190, 145, -105, 240, -120],
      [-260, 120, -140, 145, -90, 230],
      [130, 140, 210, 195, 290, 150],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of cracks) {
      ctx.beginPath();
      ctx.moveTo(lake.centerX + x1, lake.centerY + y1);
      ctx.lineTo(lake.centerX + x2, lake.centerY + y2);
      ctx.lineTo(lake.centerX + x3, lake.centerY + y3);
      ctx.stroke();
    }
    ctx.restore();

    // Frosted shoreline rim
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(lake.centerX, lake.centerY, lake.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Healing Shrine inside Slip Lake
    drawHealingShrine(ctx, state.shrineCooldownLeftSec, nowSec);
  }

  // Zone D: Ember Crystal Mine (Bottom-Right)
  const mine = ROYALE_ZONES.crystal_mine;
  if (isCircleInView(mine.centerX, mine.centerY, mine.radius + 40, view)) {
    const mineGrad = ctx.createRadialGradient(
      mine.centerX,
      mine.centerY,
      50,
      mine.centerX,
      mine.centerY,
      mine.radius,
    );
    mineGrad.addColorStop(0, '#361926');
    mineGrad.addColorStop(0.72, '#281623');
    mineGrad.addColorStop(1, 'rgba(24, 42, 62, 0)');
    ctx.fillStyle = mineGrad;
    ctx.beginPath();
    ctx.arc(mine.centerX, mine.centerY, mine.radius, 0, Math.PI * 2);
    ctx.fill();

    // Pulsing ember-magma floor veins
    const glow = 0.24 + Math.sin(nowSec * 3.1) * 0.1;
    ctx.strokeStyle = `rgba(251, 113, 133, ${glow.toFixed(3)})`;
    ctx.lineWidth = 3;
    const veins: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
      [-230, -110, -100, -40, 30, -90],
      [-120, 170, 10, 80, 160, 140],
      [80, -210, 140, -60, 240, 30],
    ];
    for (const [x1, y1, x2, y2, x3, y3] of veins) {
      ctx.beginPath();
      ctx.moveTo(mine.centerX + x1, mine.centerY + y1);
      ctx.lineTo(mine.centerX + x2, mine.centerY + y2);
      ctx.lineTo(mine.centerX + x3, mine.centerY + y3);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(mine.centerX, mine.centerY, mine.radius - 12, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Zone E: Elevated Octagonal Core Arena (Center)
  const core = ROYALE_ZONES.core_arena;
  if (isCircleInView(core.centerX, core.centerY, core.radius + 50, view)) {
    // 2.5D elevated drop lip shadow
    ctx.save();
    drawOctagonPath(ctx, core.centerX, core.centerY + 12, core.radius + 8);
    ctx.fillStyle = 'rgba(7, 13, 24, 0.65)';
    ctx.fill();

    // Stone bezel rim
    drawOctagonPath(ctx, core.centerX, core.centerY + 6, core.radius + 4);
    ctx.fillStyle = '#334155';
    ctx.fill();

    // Frost-marble plaza top
    drawOctagonPath(ctx, core.centerX, core.centerY, core.radius);
    const coreGrad = ctx.createRadialGradient(
      core.centerX,
      core.centerY,
      20,
      core.centerX,
      core.centerY,
      core.radius,
    );
    coreGrad.addColorStop(0, '#364A68');
    coreGrad.addColorStop(0.65, '#273750');
    coreGrad.addColorStop(1, '#1E2C42');
    ctx.fillStyle = coreGrad;
    ctx.fill();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.48)';
    ctx.lineWidth = 3.5;
    ctx.stroke();

    // 8 compass marble inlay spokes
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.14)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(core.centerX + Math.cos(a) * 66, core.centerY + Math.sin(a) * 66);
      ctx.lineTo(
        core.centerX + Math.cos(a) * (core.radius - 26),
        core.centerY + Math.sin(a) * (core.radius - 26),
      );
      ctx.stroke();
    }

    // Concentric arcane rune ring
    ctx.beginPath();
    ctx.arc(core.centerX, core.centerY, 170, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.24)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.lineDashOffset = -(nowSec * 14);
    ctx.stroke();
    ctx.setLineDash([]);

    // Center pedestal medallion
    ctx.beginPath();
    ctx.arc(core.centerX, core.centerY, 64, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    ctx.restore();
  }

  // Arena world boundary border
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, ROYALE_WORLD_SIZE - 6, ROYALE_WORLD_SIZE - 6);
}

function drawHealingShrine(
  ctx: CanvasRenderingContext2D,
  cooldownLeftSec: number,
  nowSec: number,
): void {
  const { x, y, radius, cooldownSec } = ROYALE_HEALING_SHRINE;
  const ready = cooldownLeftSec <= 0;
  const pulse = 0.5 + 0.5 * Math.sin(nowSec * 4);

  ctx.save();

  // Outer aura pad
  const aura = ctx.createRadialGradient(x, y, 8, x, y, radius);
  if (ready) {
    aura.addColorStop(0, `rgba(52, 211, 153, ${(0.36 + pulse * 0.14).toFixed(3)})`);
    aura.addColorStop(0.7, 'rgba(16, 185, 129, 0.14)');
    aura.addColorStop(1, 'rgba(16, 185, 129, 0)');
  } else {
    aura.addColorStop(0, 'rgba(100, 116, 139, 0.24)');
    aura.addColorStop(1, 'rgba(100, 116, 139, 0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();

  // Outer ring
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.strokeStyle = ready ? '#34D399' : 'rgba(148, 163, 184, 0.35)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // Cooldown recovery progress arc
  if (!ready && cooldownSec > 0) {
    const progress = 1 - Math.max(0, Math.min(1, cooldownLeftSec / cooldownSec));
    ctx.beginPath();
    ctx.arc(
      x,
      y,
      radius - 5,
      -Math.PI / 2,
      -Math.PI / 2 + Math.PI * 2 * progress,
    );
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 4;
    ctx.stroke();
  }

  // Center emerald healing cross
  const crossSize = ready ? 16 + pulse * 2 : 13;
  ctx.fillStyle = ready ? '#6EE7B7' : '#64748B';
  drawRoundedRectPath(ctx, x - crossSize, y - 5, crossSize * 2, 10, 4);
  ctx.fill();
  drawRoundedRectPath(ctx, x - 5, y - crossSize, 10, crossSize * 2, 4);
  ctx.fill();

  ctx.restore();
}

// ── 2. Ground Hazards ────────────────────────────────────────────────────

function drawGroundHazards(
  ctx: CanvasRenderingContext2D,
  hazards: readonly RoyaleZoneHazard[],
  view: ViewBounds,
  nowSec: number,
): void {
  for (const hz of hazards) {
    if (!isCircleInView(hz.x, hz.y, hz.radius + 30, view)) continue;

    const lifeRatio = Math.max(0, Math.min(1, hz.remainingSec / Math.max(0.1, hz.durationSec)));

    ctx.save();
    ctx.translate(hz.x, hz.y);

    if (hz.kind === 'frost_zone') {
      const grad = ctx.createRadialGradient(0, 0, hz.radius * 0.1, 0, 0, hz.radius);
      grad.addColorStop(0, 'rgba(34, 211, 238, 0.32)');
      grad.addColorStop(0.75, 'rgba(14, 165, 233, 0.18)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.fill();

      // Rotating blizzard snowflake spokes
      ctx.save();
      ctx.rotate(nowSec * 1.4);
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
        ctx.lineTo(Math.cos(a) * (hz.radius * 0.78), Math.sin(a) * (hz.radius * 0.78));
        ctx.stroke();
      }
      ctx.restore();

      // Perimeter ring (electric indigo-violet when thunder_lance combo active)
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.strokeStyle = hz.isCombo || hz.silencesDash ? '#818CF8' : '#38BDF8';
      ctx.lineWidth = hz.isCombo ? 3.5 : 2.5;
      ctx.setLineDash([12, 8]);
      ctx.lineDashOffset = -(nowSec * 40);
      ctx.stroke();
      ctx.setLineDash([]);
    } else if (hz.kind === 'magma_fissure') {
      const charge = 1 - lifeRatio;
      const grad = ctx.createRadialGradient(0, 0, 6, 0, 0, hz.radius);
      grad.addColorStop(0, `rgba(254, 240, 138, ${(0.35 + charge * 0.45).toFixed(3)})`);
      grad.addColorStop(0.55, `rgba(249, 115, 22, ${(0.35 + charge * 0.35).toFixed(3)})`);
      grad.addColorStop(1, 'rgba(220, 38, 38, 0.08)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.fill();

      // Jagged volcanic magma cracks
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 + 0.4;
        const r1 = hz.radius * 0.45;
        const r2 = hz.radius * (0.75 + charge * 0.22);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a + 0.14) * r1, Math.sin(a + 0.14) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }

      // Eruption warning telegraph ring
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius * (0.25 + 0.75 * charge), 0, Math.PI * 2);
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else if (hz.kind === 'storm_vortex') {
      const grad = ctx.createRadialGradient(0, 0, 12, 0, 0, hz.radius);
      grad.addColorStop(0, 'rgba(129, 140, 248, 0.45)');
      grad.addColorStop(0.65, 'rgba(34, 211, 238, 0.22)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.fill();

      // Swirling cyclone spiral arcs
      ctx.save();
      ctx.rotate(-nowSec * 5.2);
      ctx.strokeStyle = '#67E8F9';
      ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        const baseA = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.arc(0, 0, hz.radius * (0.35 + i * 0.15), baseA, baseA + Math.PI * 0.72);
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    } else {
      // cryo_detonation
      const pulse = 1 - lifeRatio;
      ctx.beginPath();
      ctx.arc(0, 0, hz.radius, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
      ctx.fill();
      ctx.strokeStyle = '#7DD3FC';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(0, 0, hz.radius * (1 - pulse * 0.7), 0, Math.PI * 2);
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();
  }
}

// ── 3. Y-Sorted 2.5D World Entities ──────────────────────────────────────

function drawObstacle25D(ctx: CanvasRenderingContext2D, obs: RoyaleObstacle): void {
  const { x, y, w, h, wallHeight, kind, zoneId } = obs;

  ctx.save();

  // Soft 2.5D ground drop shadow
  ctx.fillStyle = 'rgba(4, 10, 20, 0.42)';
  if (kind === 'tree') {
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5 + 8, y + h * 0.72 + 4, w * 0.68, h * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    drawRoundedRectPath(ctx, x + 7, y + 8, w, h, 8);
    ctx.fill();
  }

  if (kind === 'tree') {
    const cx = x + w * 0.5;
    const baseY = y + h * 0.72;

    // Trunk
    ctx.fillStyle = '#5C3A21';
    ctx.fillRect(cx - 7, baseY - 22, 14, 24);
    ctx.fillStyle = '#784C2C';
    ctx.fillRect(cx - 5, baseY - 22, 5, 22);

    // 3 stacked snow-dusted pine canopy tiers rising up by wallHeight
    const tiers = [
      { dy: -18, rx: w * 0.72, ry: h * 0.46, body: '#14532D', snow: '#D8F3FF' },
      { dy: -18 - wallHeight * 0.45, rx: w * 0.56, ry: h * 0.36, body: '#166534', snow: '#E0F2FE' },
      { dy: -18 - wallHeight * 0.88, rx: w * 0.36, ry: h * 0.26, body: '#15803D', snow: '#F0F9FF' },
    ];
    for (const tier of tiers) {
      const ty = baseY + tier.dy;
      ctx.beginPath();
      ctx.ellipse(cx, ty, tier.rx, tier.ry, 0, 0, Math.PI * 2);
      ctx.fillStyle = tier.body;
      ctx.fill();
      ctx.strokeStyle = '#0B331C';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Snow cap on upper face
      ctx.beginPath();
      ctx.ellipse(cx - 2, ty - tier.ry * 0.28, tier.rx * 0.68, tier.ry * 0.48, -0.08, 0, Math.PI * 2);
      ctx.fillStyle = tier.snow;
      ctx.globalAlpha = 0.82;
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  } else if (kind === 'rock') {
    const isMine = zoneId === 'crystal_mine';
    const frontColor = isMine ? '#3D1E2D' : '#2C4257';
    const topColor = isMine ? '#5B2D41' : '#4E708E';
    const rimColor = isMine ? '#FB7185' : '#93C5FD';

    // Extruded vertical rock face
    drawRoundedRectPath(ctx, x, y + h - wallHeight * 0.35, w, wallHeight * 0.35, 8);
    ctx.fillStyle = frontColor;
    ctx.fill();

    drawRoundedRectPath(ctx, x, y - wallHeight * 0.55, w, h + wallHeight * 0.55, 10);
    ctx.fillStyle = frontColor;
    ctx.fill();

    // Raised beveled rock top slab
    drawRoundedRectPath(ctx, x + 2, y - wallHeight, w - 4, h, 10);
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.strokeStyle = isMine ? 'rgba(251, 113, 133, 0.5)' : 'rgba(186, 230, 253, 0.45)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // Glowing ember crystal veins for Ember Crystal Mine
    if (isMine) {
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x + w * 0.22, y - wallHeight + h * 0.3);
      ctx.lineTo(x + w * 0.52, y - wallHeight + h * 0.55);
      ctx.lineTo(x + w * 0.78, y - wallHeight + h * 0.28);
      ctx.stroke();

      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(x + w * 0.52, y - wallHeight + h * 0.55, 3.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Frosted rock highlight
      ctx.fillStyle = 'rgba(224, 242, 254, 0.25)';
      drawRoundedRectPath(ctx, x + 6, y - wallHeight + 4, w - 16, Math.max(6, h * 0.26), 4);
      ctx.fill();
    }
  } else if (kind === 'pillar') {
    const isCore = zoneId === 'core_arena';
    const frontColor = isCore ? '#334155' : '#294058';
    const topColor = isCore ? '#64748B' : '#5B86A8';
    const trimColor = isCore ? '#FACC15' : '#7DD3FC';

    // Base plinth
    drawRoundedRectPath(ctx, x - 3, y + h - 12, w + 6, 16, 6);
    ctx.fillStyle = '#1E293B';
    ctx.fill();

    // Extruded vertical column body
    drawRoundedRectPath(ctx, x, y - wallHeight, w, h + wallHeight, 8);
    ctx.fillStyle = frontColor;
    ctx.fill();

    // Vertical flute lines on front face
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 2; i++) {
      const lx = x + (w * i) / 3;
      ctx.beginPath();
      ctx.moveTo(lx, y - wallHeight + h);
      ctx.lineTo(lx, y + h - 4);
      ctx.stroke();
    }

    // Capital top cap
    drawRoundedRectPath(ctx, x - 2, y - wallHeight - 2, w + 4, h, 8);
    ctx.fillStyle = topColor;
    ctx.fill();
    ctx.strokeStyle = trimColor;
    ctx.lineWidth = isCore ? 2.2 : 1.6;
    ctx.stroke();

    // Inner rune diamond on top
    ctx.fillStyle = isCore ? 'rgba(250, 204, 21, 0.35)' : 'rgba(186, 230, 253, 0.3)';
    ctx.beginPath();
    ctx.moveTo(x + w * 0.5, y - wallHeight + 8);
    ctx.lineTo(x + w - 10, y - wallHeight + h * 0.5);
    ctx.lineTo(x + w * 0.5, y - wallHeight + h - 8);
    ctx.lineTo(x + 10, y - wallHeight + h * 0.5);
    ctx.closePath();
    ctx.fill();
  } else {
    // Ice Ruins extruded stone wall
    drawRoundedRectPath(ctx, x, y - wallHeight, w, h + wallHeight, 6);
    ctx.fillStyle = '#2B3E54';
    ctx.fill();

    // Stone brick mortar lines on extruded front face
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
    ctx.lineWidth = 1.2;
    const midWallY = y + h - wallHeight * 0.5;
    ctx.beginPath();
    ctx.moveTo(x + 3, midWallY);
    ctx.lineTo(x + w - 3, midWallY);
    ctx.stroke();

    // Frosted top slab
    drawRoundedRectPath(ctx, x, y - wallHeight, w, h, 6);
    ctx.fillStyle = '#5B7A99';
    ctx.fill();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Snow highlight strip along front top lip
    ctx.fillStyle = 'rgba(224, 242, 254, 0.38)';
    ctx.fillRect(x + 4, y - wallHeight + 3, w - 8, Math.min(8, h * 0.35));
  }

  ctx.restore();
}

function drawBush25D(
  ctx: CanvasRenderingContext2D,
  bush: RoyaleBush,
  observerInside: boolean,
): void {
  const { x, y, radius } = bush;

  ctx.save();
  if (observerInside) {
    ctx.globalAlpha = 0.42;
  }

  // Soft ground shadow
  ctx.fillStyle = 'rgba(4, 15, 18, 0.35)';
  ctx.beginPath();
  ctx.ellipse(x + 4, y + radius * 0.28, radius * 1.02, radius * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();

  // Multi-lobe snowy evergreen shrub cluster
  const lobes: ReadonlyArray<readonly [number, number, number, string]> = [
    [-radius * 0.42, radius * 0.08, radius * 0.56, '#14532D'],
    [radius * 0.42, radius * 0.1, radius * 0.54, '#14532D'],
    [0, radius * 0.16, radius * 0.62, '#166534'],
    [-radius * 0.25, -radius * 0.24, radius * 0.52, '#15803D'],
    [radius * 0.26, -radius * 0.2, radius * 0.5, '#15803D'],
    [0, -radius * 0.1, radius * 0.56, '#1B8F45'],
  ];

  for (const [dx, dy, r, color] of lobes) {
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
  }

  // Frost highlights on upper leaf clusters
  ctx.fillStyle = 'rgba(224, 242, 254, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x - radius * 0.2, y - radius * 0.32, radius * 0.28, radius * 0.16, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(x + radius * 0.24, y - radius * 0.26, radius * 0.24, radius * 0.14, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Subtle stealth boundary ring when observer is inside
  if (observerInside) {
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#4ADE80';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawChest25D(
  ctx: CanvasRenderingContext2D,
  chest: RoyaleChest,
  nowSec: number,
): void {
  const isGold = chest.tier === 'golden';
  const w = isGold ? 46 : 36;
  const h = isGold ? 30 : 24;
  const wallH = isGold ? 22 : 16;
  const pulse = 0.5 + 0.5 * Math.sin(nowSec * 5);

  ctx.save();
  ctx.translate(chest.x, chest.y);

  // Glowing ground aura
  const auraR = isGold ? 54 + pulse * 10 : 34;
  const aura = ctx.createRadialGradient(0, 0, 6, 0, 0, auraR);
  if (isGold) {
    aura.addColorStop(0, 'rgba(250, 204, 21, 0.48)');
    aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
  } else {
    aura.addColorStop(0, 'rgba(56, 189, 248, 0.34)');
    aura.addColorStop(1, 'rgba(56, 189, 248, 0)');
  }
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(0, 0, auraR, 0, Math.PI * 2);
  ctx.fill();

  // Drop shadow
  ctx.fillStyle = 'rgba(4, 10, 20, 0.48)';
  ctx.beginPath();
  ctx.ellipse(2, 10, w * 0.62, h * 0.45, 0, 0, Math.PI * 2);
  ctx.fill();

  // Extruded chest body
  drawRoundedRectPath(ctx, -w / 2, -h / 2 - wallH * 0.4, w, h + wallH * 0.4, 6);
  ctx.fillStyle = isGold ? '#B45309' : '#1E40AF';
  ctx.fill();
  ctx.strokeStyle = isGold ? '#FDE047' : '#7DD3FC';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Lid top face
  drawRoundedRectPath(ctx, -w / 2 - 1, -h / 2 - wallH, w + 2, h * 0.85, 6);
  ctx.fillStyle = isGold ? '#F59E0B' : '#0284C7';
  ctx.fill();
  ctx.strokeStyle = isGold ? '#FEF08A' : '#BAE6FD';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Metallic straps & center lock clasp
  ctx.fillStyle = isGold ? '#FEF08A' : '#E0F2FE';
  ctx.fillRect(-w * 0.28, -h / 2 - wallH, 5, h * 0.85);
  ctx.fillRect(w * 0.28 - 5, -h / 2 - wallH, 5, h * 0.85);

  drawRoundedRectPath(ctx, -5, -wallH * 0.55, 10, 11, 3);
  ctx.fillStyle = isGold ? '#FFFBEB' : '#38BDF8';
  ctx.fill();
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Subtle vertical light shaft on Golden Chest
  if (isGold) {
    const beamGrad = ctx.createLinearGradient(0, -wallH - 120, 0, -wallH);
    beamGrad.addColorStop(0, 'rgba(250, 204, 21, 0)');
    beamGrad.addColorStop(1, `rgba(250, 204, 21, ${(0.22 + pulse * 0.14).toFixed(3)})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-16, -wallH - 120, 32, 120);
  }

  // Chest HP bar (visible when damaged or golden)
  if (chest.hp < chest.maxHp || isGold) {
    const bw = isGold ? 50 : 40;
    const bh = 5;
    const bx = -bw / 2;
    const by = -h / 2 - wallH - 14;
    const ratio = Math.max(0, Math.min(1, chest.hp / Math.max(1, chest.maxHp)));

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    drawRoundedRectPath(ctx, bx - 1, by - 1, bw + 2, bh + 2, 3);
    ctx.fill();

    ctx.fillStyle = isGold ? '#FACC15' : '#38BDF8';
    if (ratio > 0) {
      drawRoundedRectPath(ctx, bx, by, bw * ratio, bh, 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawXpOrb25D(
  ctx: CanvasRenderingContext2D,
  orb: RoyaleXpOrb,
  nowSec: number,
): void {
  const bob = Math.sin(nowSec * 4.8 + orb.x * 0.04 + orb.y * 0.03) * 3.2;
  const r = orb.radius;

  ctx.save();
  ctx.translate(orb.x, orb.y);

  // Soft elliptical shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.36)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.55, r * 0.85, r * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -4 + bob);

  if (orb.kind === 'soul') {
    const pulse = 1 + Math.sin(nowSec * 8 + orb.x) * 0.16;
    const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, r * 2.1 * pulse);
    halo.addColorStop(0, 'rgba(254, 240, 138, 0.85)');
    halo.addColorStop(0.5, 'rgba(245, 158, 11, 0.35)');
    halo.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.1 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Golden diamond PvP Soul Orb
    ctx.beginPath();
    ctx.moveTo(0, -r * 1.15);
    ctx.lineTo(r * 0.9, 0);
    ctx.lineTo(0, r * 1.15);
    ctx.lineTo(-r * 0.9, 0);
    ctx.closePath();
    ctx.fillStyle = '#FACC15';
    ctx.fill();
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-1.5, -2.5, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  } else if (orb.kind === 'crystal') {
    // Large radiant XP crystal
    ctx.fillStyle = 'rgba(167, 139, 250, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r * 1.25);
    ctx.lineTo(r * 0.85, -r * 0.15);
    ctx.lineTo(r * 0.55, r * 0.95);
    ctx.lineTo(-r * 0.55, r * 0.95);
    ctx.lineTo(-r * 0.85, -r * 0.15);
    ctx.closePath();
    ctx.fillStyle = '#C084FC';
    ctx.fill();
    ctx.strokeStyle = '#F5D0FE';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(-2, -3, 2.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (orb.kind === 'medium') {
    ctx.fillStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.82, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.82, 0);
    ctx.closePath();
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else {
    // Small XP orb
    ctx.fillStyle = 'rgba(52, 211, 153, 0.26)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.78, 0, Math.PI * 2);
    ctx.fillStyle = '#34D399';
    ctx.fill();
    ctx.fillStyle = '#ECFDF5';
    ctx.beginPath();
    ctx.arc(-1.5, -1.5, r * 0.26, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawDecoy25D(
  ctx: CanvasRenderingContext2D,
  decoy: RoyaleDecoy,
  nowSec: number,
): void {
  const theme = getAnimalAvatarTheme(decoy.animal);
  const progress = Math.max(0, Math.min(1, 1 - decoy.remainingSec / 1.3));
  const pulse = 1 + Math.sin(nowSec * 18) * 0.1;

  ctx.save();
  ctx.translate(decoy.x, decoy.y);

  // Expanding detonation telegraph ring on ground
  ctx.beginPath();
  ctx.arc(0, 0, decoy.detonationRadius, 0, Math.PI * 2);
  ctx.fillStyle = `rgba(232, 121, 249, ${(0.08 + progress * 0.14).toFixed(3)})`;
  ctx.fill();
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.65)';
  ctx.lineWidth = 2;
  ctx.setLineDash([8, 6]);
  ctx.stroke();
  ctx.setLineDash([]);

  // Shrinking fuse ring
  ctx.beginPath();
  ctx.arc(0, 0, decoy.detonationRadius * (1 - progress * 0.85), 0, Math.PI * 2);
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Holographic animal body
  ctx.globalAlpha = 0.65;
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.arc(0, -4, decoy.radius, 0, Math.PI * 2);
  ctx.fillStyle = theme.bgStart;
  ctx.fill();
  ctx.strokeStyle = '#E879F9';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.restore();
}

// ── 4. Cute PAWS 2.5D Animals + Visible Held Weapons ─────────────────────

function drawAnimalSpeciesFeatures(
  ctx: CanvasRenderingContext2D,
  animal: AnimalId,
  r: number,
  bgStart: string,
  bgEnd: string,
): void {
  ctx.save();
  switch (animal) {
    case 'dog': {
      // Floppy cute Corgi ears
      ctx.fillStyle = bgEnd;
      ctx.beginPath();
      ctx.ellipse(-r * 0.72, -r * 0.56, r * 0.34, r * 0.5, -0.45, 0, Math.PI * 2);
      ctx.ellipse(r * 0.72, -r * 0.56, r * 0.34, r * 0.5, 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FEF3C7';
      ctx.beginPath();
      ctx.ellipse(-r * 0.7, -r * 0.54, r * 0.18, r * 0.3, -0.45, 0, Math.PI * 2);
      ctx.ellipse(r * 0.7, -r * 0.54, r * 0.18, r * 0.3, 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'cat': {
      // Sharp pointed cat ears
      ctx.fillStyle = bgEnd;
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, -r * 0.35);
      ctx.lineTo(-r * 0.68, -r * 1.15);
      ctx.lineTo(-r * 0.15, -r * 0.78);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(r * 0.85, -r * 0.35);
      ctx.lineTo(r * 0.68, -r * 1.15);
      ctx.lineTo(r * 0.15, -r * 0.78);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#F9A8D4';
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, -r * 0.48);
      ctx.lineTo(-r * 0.62, -r * 0.92);
      ctx.lineTo(-r * 0.28, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.7, -r * 0.48);
      ctx.lineTo(r * 0.62, -r * 0.92);
      ctx.lineTo(r * 0.28, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'duck': {
      // Fluffy yellow duck tuft on top
      ctx.fillStyle = bgStart;
      ctx.beginPath();
      ctx.ellipse(-3, -r * 0.96, 5, 7, -0.3, 0, Math.PI * 2);
      ctx.ellipse(4, -r * 0.92, 4.5, 6, 0.35, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'shark': {
      // Iconic shark dorsal fin on top
      ctx.fillStyle = bgEnd;
      ctx.beginPath();
      ctx.moveTo(-r * 0.35, -r * 0.72);
      ctx.quadraticCurveTo(0, -r * 1.55, r * 0.45, -r * 0.95);
      ctx.lineTo(r * 0.28, -r * 0.72);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'dino': {
      // Cute 3 dino head ridges
      ctx.fillStyle = '#16A34A';
      for (const offset of [-0.45, 0, 0.45]) {
        ctx.beginPath();
        ctx.moveTo(r * (offset - 0.18), -r * 0.74);
        ctx.lineTo(r * offset, -r * 1.18);
        ctx.lineTo(r * (offset + 0.18), -r * 0.74);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'panda': {
      // Dark round panda ears
      ctx.fillStyle = '#1E293B';
      ctx.beginPath();
      ctx.arc(-r * 0.72, -r * 0.72, r * 0.36, 0, Math.PI * 2);
      ctx.arc(r * 0.72, -r * 0.72, r * 0.36, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'chicken': {
      // Red chicken comb
      ctx.fillStyle = '#EF4444';
      ctx.beginPath();
      ctx.arc(-5, -r * 0.95, 5, 0, Math.PI * 2);
      ctx.arc(1, -r * 1.05, 5.5, 0, Math.PI * 2);
      ctx.arc(7, -r * 0.92, 4.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bunny': {
      // Tall expressive bunny ears
      ctx.fillStyle = '#FDF2F8';
      ctx.strokeStyle = bgEnd;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, -r * 1.28, r * 0.24, r * 0.62, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(r * 0.42, -r * 1.28, r * 0.24, r * 0.62, 0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F472B6';
      ctx.beginPath();
      ctx.ellipse(-r * 0.42, -r * 1.28, r * 0.11, r * 0.4, -0.15, 0, Math.PI * 2);
      ctx.ellipse(r * 0.42, -r * 1.28, r * 0.11, r * 0.4, 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

function drawHeldWeapon25D(
  ctx: CanvasRenderingContext2D,
  weaponId: RoyaleWeaponId,
  fighter: RoyaleFighterEntity,
  nowSec: number,
): void {
  const isSpinning = fighter.spinTimer > 0;
  const swingProgress = Math.min(1, fighter.weaponSwingTimer / 0.18);
  const swingDir = fighter.basicHitStep % 2 === 0 ? 1 : -1;

  // Determine pure-melee weapon rotation & thrust/slash offset
  let angle = fighter.aimAngle;
  let reachOffset = 0;

  if (isSpinning) {
    angle = nowSec * 22;
  } else if (weaponId === 'frostblade' || weaponId === 'titan_shovel') {
    if (swingProgress > 0) {
      angle += Math.sin(swingProgress * Math.PI) * 1.15 * swingDir;
      reachOffset = Math.sin(swingProgress * Math.PI) * 7;
    }
  } else if (weaponId === 'twin_claws') {
    if (swingProgress > 0) {
      angle += Math.sin(swingProgress * Math.PI) * 0.55 * swingDir;
      reachOffset = Math.sin(swingProgress * Math.PI) * 10;
    }
  } else {
    // frost_spear thrusts boldly forward along aimAngle on swing
    if (swingProgress > 0) {
      reachOffset = Math.sin(swingProgress * Math.PI) * 18;
    }
  }

  ctx.save();
  ctx.rotate(angle);

  // Spinning blur trail for Frostblade Q / R
  if (isSpinning && weaponId === 'frostblade') {
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, 56, -Math.PI * 0.65, Math.PI * 0.15);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();
    ctx.restore();
  }

  if (weaponId !== 'twin_claws') {
    ctx.translate(fighter.radius * 0.72 + reachOffset, 8);
  }

  switch (weaponId) {
    case 'frostblade': {
      // Grip & pommel
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-10, -2.5, 11, 5);
      ctx.fillStyle = '#FACC15';
      ctx.beginPath();
      ctx.arc(-11, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Golden crossguard
      drawRoundedRectPath(ctx, -1, -9, 5, 18, 2);
      ctx.fillStyle = '#F59E0B';
      ctx.fill();
      ctx.strokeStyle = '#FEF08A';
      ctx.lineWidth = 1;
      ctx.stroke();

      // Gleaming cyan double-edge crystal blade
      ctx.beginPath();
      ctx.moveTo(4, -5.2);
      ctx.lineTo(31, -3.4);
      ctx.lineTo(39, 0);
      ctx.lineTo(31, 3.4);
      ctx.lineTo(4, 5.2);
      ctx.closePath();
      const bladeGrad = ctx.createLinearGradient(4, -5, 39, 5);
      bladeGrad.addColorStop(0, '#0EA5E9');
      bladeGrad.addColorStop(0.55, '#7DD3FC');
      bladeGrad.addColorStop(1, '#F0F9FF');
      ctx.fillStyle = bladeGrad;
      ctx.fill();
      ctx.strokeStyle = '#E0F2FE';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Center ice ridge line
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(34, 0);
      ctx.stroke();
      break;
    }

    case 'titan_shovel': {
      // Thick reinforced bronze-wood handle
      ctx.fillStyle = '#78350F';
      ctx.fillRect(-12, -3.2, 30, 6.4);
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-12, -3.2, 30, 6.4);

      // Collar ring
      ctx.fillStyle = '#FBBF24';
      ctx.fillRect(15, -5.5, 5, 11);

      // Broad heavy battle shovel / hammer head
      ctx.beginPath();
      ctx.moveTo(19, -12.5);
      ctx.lineTo(34, -10.5);
      ctx.lineTo(39, 0);
      ctx.lineTo(34, 10.5);
      ctx.lineTo(19, 12.5);
      ctx.closePath();
      const headGrad = ctx.createLinearGradient(19, -12, 39, 12);
      headGrad.addColorStop(0, '#64748B');
      headGrad.addColorStop(0.6, '#CBD5E1');
      headGrad.addColorStop(1, '#38BDF8');
      ctx.fillStyle = headGrad;
      ctx.fill();
      ctx.strokeStyle = '#F59E0B';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Center impact emblem
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(28, 0, 3.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'twin_claws': {
      // Dual curved neon-pink / frost assassin claws on BOTH sides of the fighter
      for (const side of [-1, 1] as const) {
        const handAdvance =
          swingProgress > 0 && (side === swingDir || fighter.basicHitStep === 0)
            ? reachOffset * 1.15
            : reachOffset * 0.35;
        ctx.save();
        ctx.translate(fighter.radius * 0.62 + handAdvance, side * 12);
        ctx.scale(1, side);

        // Dark rose-steel gauntlet knuckle guard
        drawRoundedRectPath(ctx, -6, -4.5, 11, 9, 3);
        ctx.fillStyle = '#3B0764';
        ctx.fill();
        ctx.strokeStyle = '#F472B6';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // Three gleaming curved neon-pink / frost claw blades
        const clawOffsets = [-3.2, 0, 3.2];
        const clawLengths = [17, 22, 16];
        for (let i = 0; i < 3; i++) {
          const y0 = clawOffsets[i];
          const len = clawLengths[i];
          ctx.beginPath();
          ctx.moveTo(4, y0 - 1.3);
          ctx.quadraticCurveTo(4 + len * 0.6, y0 - 3.6, 4 + len, y0 + 2.8);
          ctx.quadraticCurveTo(4 + len * 0.52, y0 + 1.2, 4, y0 + 1.5);
          ctx.closePath();

          const clawGrad = ctx.createLinearGradient(4, y0, 4 + len, y0);
          clawGrad.addColorStop(0, '#EC4899');
          clawGrad.addColorStop(0.55, '#F472B6');
          clawGrad.addColorStop(1, '#FFF1F2');
          ctx.fillStyle = clawGrad;
          ctx.fill();

          ctx.strokeStyle = '#FDF2F8';
          ctx.lineWidth = 0.85;
          ctx.stroke();
        }

        // Crisp dual slash streak arcs during active swing
        if (swingProgress > 0) {
          ctx.beginPath();
          ctx.arc(8, 2, 19, -0.75, 0.55);
          ctx.strokeStyle = 'rgba(244, 114, 182, 0.72)';
          ctx.lineWidth = 3.2;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.restore();
      }
      break;
    }

    case 'frost_spear': {
      // Long reinforced metallic-ice spear shaft
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-20, -2.4, 52, 4.8);
      ctx.strokeStyle = '#A5B4FC';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(-20, -2.4, 52, 4.8);

      // Butt cap & frost tassel grip band
      ctx.fillStyle = '#818CF8';
      ctx.fillRect(-22, -3.5, 4.5, 7);
      ctx.fillStyle = '#E0E7FF';
      ctx.fillRect(-4, -3.2, 8, 6.4);

      // Ornate winged spear cross-collar
      ctx.fillStyle = '#6366F1';
      ctx.beginPath();
      ctx.moveTo(28, -7.5);
      ctx.lineTo(35, -3.5);
      ctx.lineTo(35, 3.5);
      ctx.lineTo(28, 7.5);
      ctx.lineTo(30.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#E0E7FF';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Gleaming elongated crystal spearhead
      ctx.beginPath();
      ctx.moveTo(33, -5.6);
      ctx.lineTo(44, -3.4);
      ctx.lineTo(56, 0);
      ctx.lineTo(44, 3.4);
      ctx.lineTo(33, 5.6);
      ctx.closePath();
      const spearGrad = ctx.createLinearGradient(33, -5, 56, 5);
      spearGrad.addColorStop(0, '#6366F1');
      spearGrad.addColorStop(0.55, '#A5B4FC');
      spearGrad.addColorStop(1, '#F8FAFC');
      ctx.fillStyle = spearGrad;
      ctx.fill();
      ctx.strokeStyle = '#EEF2FF';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      // Razor center frost ridge
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(34, 0);
      ctx.lineTo(52, 0);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
}

function drawWorldCrown(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  ctx.beginPath();
  ctx.moveTo(-11, 6);
  ctx.lineTo(-13, -6);
  ctx.lineTo(-5, 0);
  ctx.lineTo(0, -10);
  ctx.lineTo(5, 0);
  ctx.lineTo(13, -6);
  ctx.lineTo(11, 6);
  ctx.closePath();

  const grad = ctx.createLinearGradient(0, -10, 0, 6);
  grad.addColorStop(0, '#FEF08A');
  grad.addColorStop(0.6, '#FACC15');
  grad.addColorStop(1, '#EA580C');
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = '#7F1D1D';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Crimson bounty gem
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, 1.5, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFighter25D(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  fighter: RoyaleFighterEntity,
  isLocal: boolean,
  nowSec: number,
): void {
  const theme = getAnimalAvatarTheme(fighter.animal);
  const r = fighter.radius;
  const speed = Math.hypot(fighter.vx, fighter.vy);
  const bob = speed > 15 ? Math.abs(Math.sin(fighter.walkPhase)) * 4.5 : Math.sin(nowSec * 3.2 + fighter.x) * 1.1;

  const isFrozen = state.elapsedSec < fighter.frozenUntil;
  const isStunned = state.elapsedSec < fighter.stunnedUntil;
  const isBurning = state.elapsedSec < fighter.burnUntil;
  const isSlowed = state.elapsedSec < fighter.slowUntil;
  const isShimmer = state.elapsedSec < fighter.stealthShimmerUntil;
  const isMostWanted = fighter.isMostWanted || fighter.id === state.mostWantedId;

  ctx.save();
  ctx.translate(fighter.x, fighter.y);

  // 1. Most Wanted Sky Beacon Column (rises high off-screen!)
  if (isMostWanted) {
    const beaconPulse = 0.5 + 0.5 * Math.sin(nowSec * 5.2);
    const beamGrad = ctx.createLinearGradient(0, -680, 0, 12);
    beamGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
    beamGrad.addColorStop(0.45, `rgba(239, 68, 68, ${(0.16 + beaconPulse * 0.08).toFixed(3)})`);
    beamGrad.addColorStop(0.85, `rgba(250, 204, 21, ${(0.28 + beaconPulse * 0.1).toFixed(3)})`);
    beamGrad.addColorStop(1, 'rgba(250, 204, 21, 0.05)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-26, -680, 52, 692);

    // Core inner golden shaft
    const innerGrad = ctx.createLinearGradient(0, -520, 0, 6);
    innerGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
    innerGrad.addColorStop(1, 'rgba(254, 240, 138, 0.34)');
    ctx.fillStyle = innerGrad;
    ctx.fillRect(-8, -520, 16, 526);
  }

  // 2. Soft elliptical ground shadow
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.62, r * 0.98, r * 0.48, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. Active Synergy Combo elemental aura ring on ground
  if (fighter.combos.length > 0) {
    const leadCombo = ROYALE_COMBOS[fighter.combos[0]];
    const auraColor = leadCombo?.accentColor ?? '#FACC15';
    ctx.save();
    ctx.scale(1, 0.58);
    ctx.rotate(nowSec * 1.8);
    ctx.beginPath();
    ctx.arc(0, r * 0.9, r + 11, 0, Math.PI * 2);
    ctx.strokeStyle = auraColor;
    ctx.lineWidth = 2.8;
    ctx.setLineDash([10, 7]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // 4. Local fighter ground ring & subtle aim indicator
  if (isLocal) {
    ctx.save();
    ctx.scale(1, 0.56);
    ctx.beginPath();
    ctx.arc(0, r * 0.95, r + 6, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.85)';
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();

    // Subtle directional aim chevron around feet
    const tipDist = r + 18;
    const ax = Math.cos(fighter.aimAngle);
    const ay = Math.sin(fighter.aimAngle);
    ctx.fillStyle = 'rgba(125, 211, 252, 0.8)';
    ctx.beginPath();
    ctx.moveTo(ax * (tipDist + 7), ay * (tipDist + 7));
    ctx.lineTo(
      ax * tipDist - ay * 4.5,
      ay * tipDist + ax * 4.5,
    );
    ctx.lineTo(
      ax * tipDist + ay * 4.5,
      ay * tipDist - ax * 4.5,
    );
    ctx.closePath();
    ctx.fill();
  } else if (isMostWanted) {
    // Crimson-gold ground ring for Most Wanted
    ctx.save();
    ctx.scale(1, 0.56);
    ctx.beginPath();
    ctx.arc(0, r * 0.95, r + 9, 0, Math.PI * 2);
    ctx.strokeStyle = '#EF4444';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
  }

  // Slow frost ground ring
  if (isSlowed) {
    ctx.save();
    ctx.scale(1, 0.55);
    ctx.beginPath();
    ctx.arc(0, r * 0.9, r + 4, 0, Math.PI * 2);
    ctx.strokeStyle = '#67E8F9';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  // 5. Character body + held 2.5D weapon (translated upward by walk bob)
  ctx.save();
  ctx.translate(0, -6 - bob);
  if (isShimmer || (isLocal && fighter.inBush && !isMostWanted)) {
    ctx.globalAlpha = isShimmer ? 0.45 : 0.72;
  }

  // Species ears / fins / crest behind body
  drawAnimalSpeciesFeatures(ctx, fighter.animal, r, theme.bgStart, theme.bgEnd);

  // Cute chubby PAWS body sphere with 2.5D shading
  const bodyGrad = ctx.createRadialGradient(-r * 0.3, -r * 0.35, 3, 0, 0, r * 1.1);
  bodyGrad.addColorStop(0, theme.bgStart);
  bodyGrad.addColorStop(1, theme.bgEnd);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Crisp outer rim
  ctx.lineWidth = isLocal ? 2.4 : 2;
  ctx.strokeStyle = isMostWanted ? '#FACC15' : theme.ringHex;
  ctx.stroke();

  // Cute pale muzzle / belly highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, r * 0.3, r * 0.56, r * 0.38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Expressive eyes shifted subtly toward aimAngle
  const lookX = Math.cos(fighter.aimAngle) * 3.8;
  const lookY = Math.sin(fighter.aimAngle) * 2.6;

  if (fighter.animal === 'panda') {
    // Panda signature dark eye patches
    ctx.fillStyle = '#0F172A';
    ctx.beginPath();
    ctx.ellipse(-5.5 + lookX * 0.7, -2.5 + lookY * 0.7, 4.4, 3.6, -0.2, 0, Math.PI * 2);
    ctx.ellipse(5.5 + lookX * 0.7, -2.5 + lookY * 0.7, 4.4, 3.6, 0.2, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyes
  ctx.fillStyle = fighter.animal === 'panda' ? '#FFFFFF' : '#0F172A';
  ctx.beginPath();
  ctx.arc(-5.4 + lookX, -2.6 + lookY, 2.6, 0, Math.PI * 2);
  ctx.arc(5.4 + lookX, -2.6 + lookY, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // Eye sparkles
  ctx.fillStyle = fighter.animal === 'panda' ? '#0F172A' : '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-6.1 + lookX, -3.5 + lookY, 1.0, 0, Math.PI * 2);
  ctx.arc(4.7 + lookX, -3.5 + lookY, 1.0, 0, Math.PI * 2);
  ctx.fill();

  // Cute duck/chicken beak or rosy cheeks
  if (fighter.animal === 'duck' || fighter.animal === 'chicken') {
    ctx.fillStyle = '#F97316';
    ctx.beginPath();
    ctx.ellipse(lookX * 1.1, 3 + lookY, 5.2, 2.9, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(251, 113, 133, 0.55)';
    ctx.beginPath();
    ctx.arc(-9.2 + lookX * 0.6, 2.2 + lookY * 0.6, 2.5, 0, Math.PI * 2);
    ctx.arc(9.2 + lookX * 0.6, 2.2 + lookY * 0.6, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hit flash overlay
  if (fighter.hitFlashTimer > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
    ctx.fill();
  }

  // Visible 2.5D Held Weapon!
  drawHeldWeapon25D(ctx, fighter.weaponId, fighter, nowSec);

  // Shield crystal bubble
  if (fighter.shield > 0) {
    ctx.beginPath();
    ctx.arc(0, 0, r + 6, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Frozen ice-block overlay
  if (isFrozen) {
    drawRoundedRectPath(ctx, -r - 4, -r - 5, (r + 4) * 2, (r + 5) * 2, 7);
    ctx.fillStyle = 'rgba(186, 230, 253, 0.45)';
    ctx.fill();
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  }

  // Burning flame embers
  if (isBurning) {
    for (let i = 0; i < 3; i++) {
      const phase = (nowSec * 3.5 + i * 0.33) % 1;
      const fx = Math.sin(nowSec * 7 + i * 2.1) * (r * 0.65);
      const fy = r * 0.3 - phase * (r * 1.6);
      ctx.fillStyle = phase < 0.5 ? '#FB923C' : '#FACC15';
      ctx.beginPath();
      ctx.arc(fx, fy, 3.2 * (1 - phase * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Orbiting stun stars above head
  if (isStunned) {
    for (let i = 0; i < 3; i++) {
      const a = nowSec * 6.5 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * 14;
      const sy = -r - 8 + Math.sin(a) * 4.5;
      ctx.fillStyle = '#FDE047';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore(); // end body bob group

  // 6. Clean Overhead Nameplate (Lv.X + Name + HP/Shield + CP + Most Wanted Crown)
  const plateY = -r - 28;
  const barW = 58;
  const barH = 6.5;

  // HP + Shield bar background
  drawRoundedRectPath(ctx, -barW / 2 - 1, plateY - 1, barW + 2, barH + 2, 3.5);
  ctx.fillStyle = 'rgba(9, 14, 26, 0.85)';
  ctx.fill();

  const maxHp = Math.max(1, fighter.maxHp);
  const hpRatio = Math.max(0, Math.min(1, fighter.hp / maxHp));
  if (hpRatio > 0) {
    drawRoundedRectPath(ctx, -barW / 2, plateY, barW * hpRatio, barH, 2.5);
    ctx.fillStyle = isLocal ? '#34D399' : isMostWanted ? '#FACC15' : '#FB7185';
    ctx.fill();
  }

  // Shield overlay segment on HP bar
  if (fighter.shield > 0) {
    const shieldRatio = Math.max(0, Math.min(1, fighter.shield / maxHp));
    const sw = barW * shieldRatio;
    drawRoundedRectPath(ctx, -barW / 2, plateY, sw, 3, 1.5);
    ctx.fillStyle = '#7DD3FC';
    ctx.fill();
  }

  // Name + Lv + CP text line above HP bar
  const displayName =
    fighter.name.length > 11 ? `${fighter.name.slice(0, 10)}…` : fighter.name;
  ctx.font = '700 10.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'bottom';

  const label = `Lv.${fighter.level} ${displayName}`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(7, 11, 20, 0.9)';
  ctx.strokeText(label, 0, plateY - 4);
  ctx.fillStyle = isLocal ? '#E0F2FE' : isMostWanted ? '#FEF08A' : '#F8FAFC';
  ctx.fillText(label, 0, plateY - 4);

  // Compact CP badge below HP bar
  ctx.font = '700 9px system-ui, -apple-system, sans-serif';
  ctx.textBaseline = 'top';
  const cpLabel = `⚡${Math.round(fighter.cp)}`;
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = 'rgba(7, 11, 20, 0.88)';
  ctx.strokeText(cpLabel, 0, plateY + barH + 2);
  ctx.fillStyle = isMostWanted ? '#FDE047' : '#93C5FD';
  ctx.fillText(cpLabel, 0, plateY + barH + 2);

  // Animated Most Wanted Crown above nameplate
  if (isMostWanted) {
    const crownBob = Math.sin(nowSec * 6) * 3;
    drawWorldCrown(ctx, 0, plateY - 26 + crownBob, 1.05);
  }

  ctx.restore();
}

// ── 5. Projectiles Pass ──────────────────────────────────────────────────

function drawProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: readonly RoyaleProjectile[],
  view: ViewBounds,
  nowSec: number,
): void {
  for (const proj of projectiles) {
    if (!isCircleInView(proj.x, proj.y, Math.max(proj.radius, 48), view)) continue;

    const angle = Math.atan2(proj.vy, proj.vx);

    ctx.save();
    ctx.translate(proj.x, proj.y);

    switch (proj.kind) {
      case 'bolt':
      case 'fan_bolt': {
        ctx.rotate(angle);
        // Tapered frost trail
        const trailGrad = ctx.createLinearGradient(-22, 0, 10, 0);
        trailGrad.addColorStop(0, 'rgba(167, 139, 250, 0)');
        trailGrad.addColorStop(1, proj.isCombo ? '#38BDF8' : '#C4B5FD');
        ctx.strokeStyle = trailGrad;
        ctx.lineWidth = proj.kind === 'fan_bolt' ? 3.5 : 4.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-22, 0);
        ctx.lineTo(6, 0);
        ctx.stroke();

        // Sharp crystalline arrowhead
        ctx.fillStyle = '#F0F9FF';
        ctx.beginPath();
        ctx.moveTo(11, 0);
        ctx.lineTo(-2, -4.5);
        ctx.lineTo(1, 0);
        ctx.lineTo(-2, 4.5);
        ctx.closePath();
        ctx.fill();
        break;
      }

      case 'rail_bolt': {
        ctx.rotate(angle);
        // Long piercing glowing rail-beam bolt
        const beamGrad = ctx.createLinearGradient(-56, 0, 18, 0);
        beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        beamGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.75)');
        beamGrad.addColorStop(1, '#FFFFFF');
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 9;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-56, 0);
        ctx.lineTo(16, 0);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-36, 0);
        ctx.lineTo(18, 0);
        ctx.stroke();
        break;
      }

      case 'snowball': {
        const r = Math.max(8, proj.radius);
        // Outer frosty glow
        ctx.fillStyle = 'rgba(34, 211, 238, 0.32)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 1.5, 0, Math.PI * 2);
        ctx.fill();

        // Packed snowball body
        const grad = ctx.createRadialGradient(-2, -2, 1, 0, 0, r);
        grad.addColorStop(0, '#FFFFFF');
        grad.addColorStop(0.7, '#BAE6FD');
        grad.addColorStop(1, '#0284C7');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'energy_orb': {
        const r = Math.max(14, proj.radius);
        const pulse = 1 + Math.sin(nowSec * 12) * 0.1;

        // Pull field indicator
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(r * 2.1, proj.aoeRadius * 0.72), 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(99, 102, 241, 0.14)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 1.6;
        ctx.setLineDash([7, 6]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Pulsing gravity core
        const orbGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, r * pulse);
        orbGrad.addColorStop(0, '#FFFFFF');
        orbGrad.addColorStop(0.45, '#38BDF8');
        orbGrad.addColorStop(1, '#4F46E5');
        ctx.fillStyle = orbGrad;
        ctx.beginPath();
        ctx.arc(0, 0, r * pulse, 0, Math.PI * 2);
        ctx.fill();
        break;
      }

      case 'ice_shard': {
        ctx.rotate(angle);
        ctx.fillStyle = '#BAE6FD';
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(10, 0);
        ctx.lineTo(0, -4.5);
        ctx.lineTo(-9, 0);
        ctx.lineTo(0, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        break;
      }

      case 'homing_mark': {
        ctx.rotate(nowSec * 10);
        // King Slayer homing Execution Mark
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(0, 0, 12, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-15, 0);
        ctx.lineTo(15, 0);
        ctx.moveTo(0, -15);
        ctx.lineTo(0, 15);
        ctx.stroke();

        ctx.fillStyle = '#FEF08A';
        ctx.beginPath();
        ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
        ctx.fill();
        break;
      }
    }

    ctx.restore();
  }
}

// ── 6. Combat Visual FX Pass ─────────────────────────────────────────────

function drawCombatFx(
  ctx: CanvasRenderingContext2D,
  fxList: readonly RoyaleVisualFx[],
  view: ViewBounds,
  nowSec: number,
): void {
  for (const fx of fxList) {
    const checkR = Math.max(fx.radius, 80);
    const inView =
      isCircleInView(fx.x, fx.y, checkR, view) ||
      (fx.tx !== undefined &&
        fx.ty !== undefined &&
        isCircleInView(fx.tx, fx.ty, checkR, view));
    if (!inView) continue;

    const dur = Math.max(0.05, fx.durationSec);
    const progress = Math.max(0, Math.min(1, 1 - fx.remainingSec / dur));
    const alpha = Math.max(0, 1 - progress);

    ctx.save();

    switch (fx.kind) {
      case 'slash': {
        // Piercing linear spear-thrust streak when (tx, ty) defines a thrust segment
        if (
          fx.tx !== undefined &&
          fx.ty !== undefined &&
          Math.hypot(fx.tx - fx.x, fx.ty - fx.y) > 12
        ) {
          const dx = fx.tx - fx.x;
          const dy = fx.ty - fx.y;
          const thrustAngle = Math.atan2(dy, dx);
          const thrustLen = Math.hypot(dx, dy);
          ctx.translate(fx.x, fx.y);
          ctx.rotate(thrustAngle);
          ctx.globalAlpha = alpha * 0.92;

          // Outer indigo-ice spear lance streak
          const lanceGrad = ctx.createLinearGradient(0, 0, thrustLen, 0);
          lanceGrad.addColorStop(0, 'rgba(129, 140, 248, 0.1)');
          lanceGrad.addColorStop(0.6, fx.color || '#818CF8');
          lanceGrad.addColorStop(1, '#FFFFFF');
          ctx.strokeStyle = lanceGrad;
          ctx.lineWidth = Math.max(3, 14 * (1 - progress * 0.55));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(thrustLen, 0);
          ctx.stroke();

          // Sharp white piercing tip diamond
          ctx.fillStyle = '#FFFFFF';
          ctx.beginPath();
          ctx.moveTo(thrustLen + 10, 0);
          ctx.lineTo(thrustLen - 12, -5.5 * (1 - progress * 0.4));
          ctx.lineTo(thrustLen - 6, 0);
          ctx.lineTo(thrustLen - 12, 5.5 * (1 - progress * 0.4));
          ctx.closePath();
          ctx.fill();
          break;
        }

        const angle = fx.angle ?? 0;
        const spread = Math.PI * 0.44;
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha * 0.9;

        // Outer glowing crescent arc
        ctx.beginPath();
        ctx.arc(0, 0, fx.radius * (0.82 + progress * 0.2), angle - spread, angle + spread);
        ctx.strokeStyle = fx.color || '#38BDF8';
        ctx.lineWidth = Math.max(2, 14 * (1 - progress * 0.65));
        ctx.lineCap = 'round';
        ctx.stroke();

        // Bright white inner razor edge
        ctx.beginPath();
        ctx.arc(0, 0, fx.radius * (0.86 + progress * 0.16), angle - spread * 0.82, angle + spread * 0.82);
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.5, 4.5 * (1 - progress * 0.6));
        ctx.stroke();
        break;
      }

      case 'spin_ring': {
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha * 0.85;
        ctx.rotate(nowSec * 16 + progress * 4);
        const r = fx.radius * (0.88 + progress * 0.15);

        ctx.strokeStyle = fx.color || '#38BDF8';
        ctx.lineWidth = 6 * (1 - progress * 0.4);
        for (let i = 0; i < 3; i++) {
          const a = (i * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(0, 0, r, a, a + Math.PI * 0.48);
          ctx.stroke();
        }
        ctx.strokeStyle = '#E0F2FE';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 1.4);
        ctx.stroke();
        break;
      }

      case 'slam': {
        ctx.translate(fx.x, fx.y);
        const r = fx.radius * (0.35 + progress * 0.72);
        ctx.globalAlpha = alpha;

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 158, 11, 0.18)';
        ctx.fill();
        ctx.strokeStyle = fx.color || '#F59E0B';
        ctx.lineWidth = 5 * (1 - progress * 0.5);
        ctx.stroke();

        // Radial shock spikes
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (r * 0.55), Math.sin(a) * (r * 0.55));
          ctx.lineTo(Math.cos(a) * (r * 1.05), Math.sin(a) * (r * 1.05));
          ctx.stroke();
        }
        break;
      }

      case 'lightning_arc': {
        const tx = fx.tx ?? fx.x + 40;
        const ty = fx.ty ?? fx.y;
        const dx = tx - fx.x;
        const dy = ty - fx.y;
        const dist = Math.max(1, Math.hypot(dx, dy));
        const perpX = -dy / dist;
        const perpY = dx / dist;
        const segments = 6;

        const pts: Array<{ x: number; y: number }> = [{ x: fx.x, y: fx.y }];
        for (let i = 1; i < segments; i++) {
          const t = i / segments;
          const jitter = Math.sin(nowSec * 65 + i * 2.7 + fx.x) * 14;
          pts.push({
            x: fx.x + dx * t + perpX * jitter,
            y: fx.y + dy * t + perpY * jitter,
          });
        }
        pts.push({ x: tx, y: ty });

        ctx.globalAlpha = alpha;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer electric glow
        ctx.beginPath();
        pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.strokeStyle = fx.color || '#38BDF8';
        ctx.lineWidth = 7 * alpha;
        ctx.stroke();

        // Crisp white core bolt
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.6 * alpha;
        ctx.stroke();
        break;
      }

      case 'explosion': {
        ctx.translate(fx.x, fx.y);
        const r = fx.radius * (0.28 + progress * 0.85);
        ctx.globalAlpha = alpha;

        const grad = ctx.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.85)');
        grad.addColorStop(0.45, fx.color || '#F97316');
        grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = fx.color || '#F97316';
        ctx.lineWidth = 4 * alpha;
        ctx.stroke();
        break;
      }

      case 'hit_spark': {
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.45 + progress * 0.8);
        ctx.strokeStyle = fx.color || '#FDE047';
        ctx.lineWidth = 2.6;
        for (let i = 0; i < 6; i++) {
          const a = (i * Math.PI) / 3 + 0.35;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (r * 0.3), Math.sin(a) * (r * 0.3));
          ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
          ctx.stroke();
        }
        break;
      }

      case 'heal_ring': {
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.5 + progress * 0.55);
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = fx.color || '#4ADE80';
        ctx.lineWidth = 3.5;
        ctx.stroke();
        break;
      }

      case 'level_up': {
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.45 + progress * 0.85);

        // Golden light pillar
        const pillar = ctx.createLinearGradient(0, -140, 0, 10);
        pillar.addColorStop(0, 'rgba(250, 204, 21, 0)');
        pillar.addColorStop(1, 'rgba(250, 204, 21, 0.55)');
        ctx.fillStyle = pillar;
        ctx.fillRect(-20, -140, 40, 150);

        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 4.5 * alpha;
        ctx.stroke();

        if (fx.text) {
          ctx.font = '900 15px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const ty = -34 - progress * 28;
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
          ctx.strokeText(fx.text, 0, ty);
          ctx.fillStyle = '#FEF08A';
          ctx.fillText(fx.text, 0, ty);
        }
        break;
      }

      case 'combo_unlock': {
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.35 + progress * 1.1);

        // Double purple-gold shockwave ring
        ctx.beginPath();
        ctx.arc(0, 0, r, 0, Math.PI * 2);
        ctx.strokeStyle = fx.color || '#E879F9';
        ctx.lineWidth = 6 * alpha;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.strokeStyle = '#FACC15';
        ctx.lineWidth = 3 * alpha;
        ctx.stroke();

        if (fx.text) {
          ctx.font = '900 14px system-ui, -apple-system, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const ty = -42 - progress * 30;
          ctx.lineWidth = 4;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
          ctx.strokeText(fx.text, 0, ty);
          ctx.fillStyle = '#F5D0FE';
          ctx.fillText(fx.text, 0, ty);
        }
        break;
      }

      case 'shield_break': {
        ctx.translate(fx.x, fx.y);
        ctx.globalAlpha = alpha;
        const r = fx.radius * (0.4 + progress * 0.9);
        ctx.strokeStyle = '#7DD3FC';
        ctx.lineWidth = 3;
        for (let i = 0; i < 8; i++) {
          const a = (i * Math.PI) / 4;
          const sx = Math.cos(a) * r;
          const sy = Math.sin(a) * r;
          ctx.beginPath();
          ctx.moveTo(sx - 5, sy - 3);
          ctx.lineTo(sx + 5, sy + 3);
          ctx.stroke();
        }
        break;
      }

      case 'dash_ghost': {
        ctx.translate(fx.x, fx.y - 6);
        ctx.globalAlpha = alpha * 0.48;
        ctx.beginPath();
        ctx.arc(0, 0, Math.max(12, fx.radius), 0, Math.PI * 2);
        ctx.fillStyle = fx.color || '#E2E8F0';
        ctx.fill();
        break;
      }

      case 'floating_text': {
        if (!fx.text) break;
        const riseY = fx.y - 20 - progress * 34;
        ctx.globalAlpha = alpha;
        ctx.font = '800 13px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 3.2;
        ctx.strokeStyle = 'rgba(9, 14, 26, 0.92)';
        ctx.strokeText(fx.text, fx.x, riseY);
        ctx.fillStyle = fx.color || '#FFFFFF';
        ctx.fillText(fx.text, fx.x, riseY);
        break;
      }
    }

    ctx.restore();
  }
}

// ── 7. Blizzard Storm Ring (World-Space) ─────────────────────────────────

function drawBlizzardStorm(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  view: ViewBounds,
  nowSec: number,
): void {
  const { centerX, centerY, safeRadius } = state.storm;

  ctx.save();

  // Translucent dark-frost storm fill outside safeRadius
  ctx.beginPath();
  ctx.rect(
    view.minX - 100,
    view.minY - 100,
    view.maxX - view.minX + 200,
    view.maxY - view.minY + 200,
  );
  if (safeRadius > 1) {
    ctx.arc(centerX, centerY, safeRadius, 0, Math.PI * 2, true);
  }
  ctx.fillStyle = 'rgba(10, 28, 56, 0.48)';
  ctx.fill('evenodd');

  // Subtle diagonal blizzard snow streaks inside the storm zone
  ctx.save();
  ctx.clip('evenodd');
  ctx.strokeStyle = 'rgba(186, 230, 253, 0.22)';
  ctx.lineWidth = 1.6;
  const spacing = 140;
  const startX = Math.floor(view.minX / spacing) * spacing;
  const startY = Math.floor(view.minY / spacing) * spacing;
  const driftX = (nowSec * 190) % spacing;
  const driftY = (nowSec * 115) % spacing;
  ctx.beginPath();
  for (let gx = startX - spacing; gx <= view.maxX + spacing; gx += spacing) {
    for (let gy = startY - spacing; gy <= view.maxY + spacing; gy += spacing) {
      const sx = gx + driftX;
      const sy = gy + driftY;
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - 24, sy - 14);
    }
  }
  ctx.stroke();
  ctx.restore();

  // Glowing Blizzard Ring wall border
  if (safeRadius > 1) {
    ctx.beginPath();
    ctx.arc(centerX, centerY, safeRadius, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.34)';
    ctx.lineWidth = 14;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(centerX, centerY, safeRadius, 0, Math.PI * 2);
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 3.2;
    ctx.setLineDash([20, 12]);
    ctx.lineDashOffset = -(nowSec * 45);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.restore();
}

// ── 8. Screen-Space Overlays (Storm Vignette & Off-Screen Most Wanted) ───

function drawOffscreenMostWantedIndicator(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  localId: string,
  viewWidth: number,
  viewHeight: number,
  camX: number,
  camY: number,
  nowSec: number,
): void {
  if (!state.mostWantedId || state.mostWantedId === localId) return;

  const target = state.fighters.find(
    (f) => f.id === state.mostWantedId && f.alive,
  );
  if (!target) return;

  const screenX = target.x - camX + viewWidth * 0.5;
  const screenY = target.y - camY + viewHeight * 0.5;

  const margin = 24;
  const isOnScreen =
    screenX >= margin &&
    screenX <= viewWidth - margin &&
    screenY >= margin &&
    screenY <= viewHeight - margin;
  if (isOnScreen) return;

  const halfW = viewWidth * 0.5;
  const halfH = viewHeight * 0.5;
  const dx = screenX - halfW;
  const dy = screenY - halfH;
  const angle = Math.atan2(dy, dx);

  const inset = 48;
  const boundX = Math.max(20, halfW - inset);
  const boundY = Math.max(20, halfH - inset);

  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const tx = Math.abs(cos) > 1e-5 ? boundX / Math.abs(cos) : Infinity;
  const ty = Math.abs(sin) > 1e-5 ? boundY / Math.abs(sin) : Infinity;
  const t = Math.min(tx, ty);

  const px = halfW + cos * t;
  const py = halfH + sin * t;

  // Distance from local fighter (or camera center if dead)
  const localFighter = state.fighters.find((f) => f.id === localId && f.alive);
  const refX = localFighter ? localFighter.x : camX;
  const refY = localFighter ? localFighter.y : camY;
  const distMeters = Math.max(
    1,
    Math.round(Math.hypot(target.x - refX, target.y - refY) / PIXELS_PER_METER),
  );

  const pulse = 1 + Math.sin(nowSec * 7.5) * 0.1;

  ctx.save();
  ctx.translate(px, py);

  // Pulsing crimson halo
  ctx.beginPath();
  ctx.arc(0, 0, 24 * pulse, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(220, 38, 38, 0.34)';
  ctx.fill();

  // Directional crimson-gold pointer arrow pointing toward Most Wanted
  ctx.save();
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(28, 0);
  ctx.lineTo(13, -9);
  ctx.lineTo(16, 0);
  ctx.lineTo(13, 9);
  ctx.closePath();
  ctx.fillStyle = '#EF4444';
  ctx.fill();
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();

  // Inner badge disc
  ctx.beginPath();
  ctx.arc(0, 0, 17, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
  ctx.fill();
  ctx.strokeStyle = '#FACC15';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  // Mini crown inside disc
  drawWorldCrown(ctx, 0, -2, 0.72);

  // Distance pill below badge
  ctx.font = '800 10.5px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  const distText = `${distMeters}m`;
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.95)';
  ctx.strokeText(distText, 0, 20);
  ctx.fillStyle = '#FEF08A';
  ctx.fillText(distText, 0, 20);

  ctx.restore();
}

function drawStormDangerVignette(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  localId: string,
  viewWidth: number,
  viewHeight: number,
  nowSec: number,
): void {
  const local = state.fighters.find((f) => f.id === localId && f.alive);
  if (!local) return;

  const dist = Math.hypot(
    local.x - state.storm.centerX,
    local.y - state.storm.centerY,
  );
  if (dist <= state.storm.safeRadius) return;

  const pulse = 0.22 + 0.1 * Math.sin(nowSec * 6.5);
  const maxDim = Math.max(viewWidth, viewHeight);
  const vignette = ctx.createRadialGradient(
    viewWidth * 0.5,
    viewHeight * 0.5,
    maxDim * 0.28,
    viewWidth * 0.5,
    viewHeight * 0.5,
    maxDim * 0.65,
  );
  vignette.addColorStop(0, 'rgba(14, 165, 233, 0)');
  vignette.addColorStop(1, `rgba(14, 165, 233, ${pulse.toFixed(3)})`);

  ctx.save();
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, viewWidth, viewHeight);
  ctx.restore();
}

// ── Main Frame Entry Point ───────────────────────────────────────────────

/**
 * Renders a complete Top-Down 2.5D frame for PAWS Arena: Weapon Royale.
 * Accepts both live host `RoyaleWorldState` and interpolated `RoyaleClientViewState`.
 */
export function renderRoyaleFrame(
  ctx: CanvasRenderingContext2D,
  state: RoyaleRenderState,
  localId: string,
  viewWidth: number,
  viewHeight: number,
  camera: RoyaleCameraState,
  nowSec: number,
  observerId?: string | null,
): void {
  if (viewWidth <= 0 || viewHeight <= 0) return;

  // Deterministic high-frequency micro-shake offset
  const shakeMag = Math.max(0, camera.shake);
  const shakeX = shakeMag > 0.1 ? Math.sin(nowSec * 73) * shakeMag : 0;
  const shakeY = shakeMag > 0.1 ? Math.cos(nowSec * 89) * shakeMag : 0;

  const camX = camera.x + shakeX;
  const camY = camera.y + shakeY;

  const view: ViewBounds = {
    minX: camX - viewWidth * 0.5 - CULL_PADDING,
    maxX: camX + viewWidth * 0.5 + CULL_PADDING,
    minY: camY - viewHeight * 0.5 - CULL_PADDING,
    maxY: camY + viewHeight * 0.5 + CULL_PADDING,
  };

  const localFighter =
    state.fighters.find((f) => f.id === localId && f.alive) ?? null;
  const observer =
    localFighter ??
    (observerId
      ? (state.fighters.find((f) => f.id === observerId && f.alive) ?? null)
      : null) ??
    (state.fighters.find((f) => f.alive) ?? null);

  ctx.save();

  // World-space camera transform
  ctx.translate(viewWidth * 0.5 - camX, viewHeight * 0.5 - camY);

  // Pass 1: Ground & 5 themed zones + Healing Shrine
  drawWorldGround(ctx, state, view, nowSec);

  // Pass 2: Ground hazards
  drawGroundHazards(ctx, state.hazards, view, nowSec);

  // Pass 3: Strict Y-Sorted 2.5D depth pass
  const drawables: DrawableItem[] = [];

  // Obstacles (trees, walls, pillars, rocks)
  for (const obs of ROYALE_OBSTACLES) {
    if (!isRectInView(obs.x, obs.y, obs.w, obs.h, obs.wallHeight, view)) continue;
    drawables.push({
      sortY: obs.y + obs.h,
      draw: () => drawObstacle25D(ctx, obs),
    });
  }

  // Stealth bushes
  for (const bush of ROYALE_BUSHES) {
    if (!isCircleInView(bush.x, bush.y, bush.radius + 16, view)) continue;
    const observerInside =
      observer !== null &&
      Math.hypot(observer.x - bush.x, observer.y - bush.y) <= bush.radius;
    drawables.push({
      sortY: bush.y + bush.radius * 0.42,
      draw: () => drawBush25D(ctx, bush, observerInside),
    });
  }

  // Active Supply Chests
  for (const chest of state.chests) {
    if (!chest.active || chest.opened) continue;
    if (!isCircleInView(chest.x, chest.y, chest.radius + 36, view)) continue;
    drawables.push({
      sortY: chest.y + chest.radius * 0.5,
      draw: () => drawChest25D(ctx, chest, nowSec),
    });
  }

  // XP Orbs & Golden PvP Soul Orbs
  for (const orb of state.xpOrbs) {
    if (!isCircleInView(orb.x, orb.y, orb.radius + 20, view)) continue;
    drawables.push({
      sortY: orb.y,
      draw: () => drawXpOrb25D(ctx, orb, nowSec),
    });
  }

  // Phantom Decoys
  for (const decoy of state.decoys) {
    if (!isCircleInView(decoy.x, decoy.y, decoy.detonationRadius + 20, view)) continue;
    drawables.push({
      sortY: decoy.y + decoy.radius * 0.6,
      draw: () => drawDecoy25D(ctx, decoy, nowSec),
    });
  }

  // Visible Fighters
  for (const fighter of state.fighters) {
    if (!fighter.alive) continue;
    if (!isFighterVisibleForRender(state, fighter, observer)) continue;
    if (!isCircleInView(fighter.x, fighter.y, fighter.radius + 64, view)) continue;
    const isLocal = fighter.id === localId;
    drawables.push({
      sortY: fighter.y + fighter.radius * 0.65,
      draw: () => drawFighter25D(ctx, state, fighter, isLocal, nowSec),
    });
  }

  drawables.sort((a, b) => a.sortY - b.sortY);
  for (const item of drawables) {
    item.draw();
  }

  // Pass 4: Projectiles (always crisp above characters)
  drawProjectiles(ctx, state.projectiles, view, nowSec);

  // Pass 5: Combat VFX & Floating Text
  drawCombatFx(ctx, state.fx, view, nowSec);

  // Pass 6: Blizzard Storm Ring
  drawBlizzardStorm(ctx, state, view, nowSec);

  ctx.restore(); // back to screen space

  // Pass 7: Screen-space overlays
  drawStormDangerVignette(ctx, state, localId, viewWidth, viewHeight, nowSec);
  drawOffscreenMostWantedIndicator(
    ctx,
    state,
    localId,
    viewWidth,
    viewHeight,
    camX,
    camY,
    nowSec,
  );
}

// Keep unused catalog reference clean if callers inspect weapon accent in future
export function getWeaponAccentColor(weaponId: RoyaleWeaponId): string {
  return ROYALE_WEAPONS[weaponId]?.accentColor ?? '#38BDF8';
}
