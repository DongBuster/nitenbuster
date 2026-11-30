import { ROYALE_COMBOS, ROYALE_DASH_CD, getWeaponSpec } from './catalog.ts';
import {
  ROYALE_CENTER,
  ROYALE_HEALING_SHRINE,
  ROYALE_ZONES,
  segmentHitsObstacle,
} from './mapLayout.ts';
import { computeDerivedStats } from './skills.ts';
import type {
  RoyaleDifficulty,
  RoyaleFighterEntity,
  RoyaleInput,
  RoyaleSkillId,
  RoyaleSkillOffer,
  RoyaleWorldState,
} from './types.ts';

export const BUSH_PROXIMITY_REVEAL_RADIUS = 95;

interface DifficultyProfile {
  sightRange: number;
  aimJitterRad: number;
  skillGate: number;
  basicDuty: number;
  moveScale: number;
  comboSpacingSec: number;
  kiteFactor: number;
  comboPickBonus: number;
  comboSetupBonus: number;
  huntMostWantedMinCpRatio: number | null;
  huntMostWantedMinHpRatio: number;
}

const DIFFICULTY_PROFILES: Record<RoyaleDifficulty, DifficultyProfile> = {
  easy: {
    sightRange: 400,
    aimJitterRad: 0.38,
    skillGate: 0.28,
    basicDuty: 0.5,
    moveScale: 0.78,
    comboSpacingSec: 2.3,
    kiteFactor: 0.25,
    comboPickBonus: 80,
    comboSetupBonus: 20,
    huntMostWantedMinCpRatio: null,
    huntMostWantedMinHpRatio: 0.85,
  },
  medium: {
    sightRange: 520,
    aimJitterRad: 0.24,
    skillGate: 0.45,
    basicDuty: 0.68,
    moveScale: 0.88,
    comboSpacingSec: 1.45,
    kiteFactor: 0.55,
    comboPickBonus: 260,
    comboSetupBonus: 55,
    huntMostWantedMinCpRatio: 0.95,
    huntMostWantedMinHpRatio: 0.65,
  },
  hard: {
    sightRange: 700,
    aimJitterRad: 0.07,
    skillGate: 0.82,
    basicDuty: 0.94,
    moveScale: 0.98,
    comboSpacingSec: 0.45,
    kiteFactor: 0.95,
    comboPickBonus: 1200,
    comboSetupBonus: 140,
    huntMostWantedMinCpRatio: 0.75,
    huntMostWantedMinHpRatio: 0.45,
  },
};

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Determines whether `target` is visible to `viewerId`.
 * Stealth bushes hide fighters from outsiders unless within 95px,
 * recently revealed by combat, or marked Most Wanted.
 */
export function isFighterVisibleTo(
  world: RoyaleWorldState,
  target: RoyaleFighterEntity,
  viewerId: string,
): boolean {
  if (target.id === viewerId) return true;
  if (!target.alive) return false;
  if (!target.inBush) return true;
  if (target.isMostWanted) return true;
  if (world.elapsedSec < target.revealedUntil) return true;

  const viewer = world.fighters.find((f) => f.id === viewerId);
  if (!viewer) return false;

  const dx = target.x - viewer.x;
  const dy = target.y - viewer.y;
  return dx * dx + dy * dy <= BUSH_PROXIMITY_REVEAL_RADIUS * BUSH_PROXIMITY_REVEAL_RADIUS;
}

/**
 * Selects a level-up skill card for an AI bot, scaling combo awareness
 * by difficulty so Easy/Normal bots build organically while Hard bots
 * aggressively complete Synergy Combos.
 */
export function chooseBotSkillOffer(
  bot: RoyaleFighterEntity,
  offers: readonly RoyaleSkillOffer[],
): RoyaleSkillId | null {
  if (offers.length === 0) return null;

  const difficulty: RoyaleDifficulty = bot.difficulty ?? 'medium';
  const profile = DIFFICULTY_PROFILES[difficulty];
  const botSeed = hashString(`${bot.id}_${bot.level}_${offers.length}`);

  let bestOffer = offers[0];
  let bestScore = -Infinity;

  for (let i = 0; i < offers.length; i++) {
    const offer = offers[i];
    let score = 0;

    // Priority for completing a Synergy Combo scales by difficulty
    if (offer.completesComboId !== null) {
      const combo = ROYALE_COMBOS[offer.completesComboId];
      const baseBonus = profile.comboPickBonus;
      score += combo?.weaponId === bot.weaponId ? baseBonus : Math.round(baseBonus * 0.85);
    }

    // Check if picking this skill sets up a future combo for this weapon
    for (const combo of Object.values(ROYALE_COMBOS)) {
      if (combo.weaponId && combo.weaponId !== bot.weaponId) continue;
      if (
        combo.requiredSkills[0] === offer.skillId ||
        combo.requiredSkills[1] === offer.skillId
      ) {
        score +=
          combo.weaponId === bot.weaponId
            ? profile.comboSetupBonus
            : Math.round(profile.comboSetupBonus * 0.5);
      }
    }

    // Core value heuristics
    if (offer.skillId === 'weapon_skill1_up') score += 130;
    else if (offer.skillId === 'weapon_skill2_up') score += 110;
    else if (offer.skillId === 'weapon_tempo') score += 95;
    else if (offer.skillId === 'passive_vamp') score += 105;
    else if (offer.skillId === 'passive_aegis') score += 90;
    else if (offer.skillId === 'passive_magnet' && bot.level <= 4) score += 115;
    else if (offer.skillId === 'passive_hunter') score += 75;

    // Slight bonus for unlocking a new Lv.1 skill early for combo flexibility
    if (offer.currentLevel === 0) score += 25;

    // Human-like build variety on Easy/Medium so not every bot picks the exact meta combo
    if (difficulty !== 'hard') {
      const jitterRange = difficulty === 'easy' ? 280 : 190;
      const noise = ((botSeed + hashString(offer.skillId) + i * 31) % jitterRange);
      score += noise;
    }

    if (score > bestScore) {
      bestScore = score;
      bestOffer = offer;
    }
  }

  return bestOffer.skillId;
}

function steerAroundObstacles(
  x: number,
  y: number,
  dirX: number,
  dirY: number,
  preferSign: number,
): { moveX: number; moveY: number } {
  const len = Math.hypot(dirX, dirY);
  if (len < 1e-4) return { moveX: 0, moveY: 0 };

  const nx = dirX / len;
  const ny = dirY / len;
  const probeDist = 58;

  if (!segmentHitsObstacle(x, y, x + nx * probeDist, y + ny * probeDist)) {
    return { moveX: nx, moveY: ny };
  }

  const baseAngle = Math.atan2(ny, nx);
  const offsets = [
    preferSign * 0.85,
    -preferSign * 0.85,
    preferSign * 1.55,
    -preferSign * 1.55,
  ];
  for (const offset of offsets) {
    const a = baseAngle + offset;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    if (!segmentHitsObstacle(x, y, x + cx * probeDist, y + cy * probeDist)) {
      return { moveX: cx, moveY: cy };
    }
  }

  return { moveX: nx, moveY: ny };
}

function isInsideStorm(world: RoyaleWorldState, x: number, y: number, margin = 0): boolean {
  const dist = Math.hypot(x - world.storm.centerX, y - world.storm.centerY);
  return dist <= Math.max(0, world.storm.safeRadius - margin);
}

/**
 * Computes tactical 60Hz input for an AI bot fighter.
 * Respects stealth bushes, storm ring, healing shrine, XP/chest farming,
 * weapon-specific range/kiting, Most Wanted hunts, and difficulty tuning.
 */
export function computeBotInput(
  world: RoyaleWorldState,
  bot: RoyaleFighterEntity,
  _dt: number,
): RoyaleInput {
  if (!bot.alive) {
    return {
      moveX: 0,
      moveY: 0,
      aimAngle: bot.aimAngle,
      basicAttack: false,
      skill1: false,
      skill2: false,
      dash: false,
      overdrive: false,
    };
  }

  const difficulty: RoyaleDifficulty = bot.difficulty ?? 'medium';
  const profile = DIFFICULTY_PROFILES[difficulty];
  const weapon = getWeaponSpec(bot.weaponId);
  const stats = computeDerivedStats(bot);

  const idHash = hashString(bot.id);
  const strafeSign = idHash % 2 === 0 ? 1 : -1;
  const phaseOffset = (idHash % 1000) * 0.01;
  const hpRatio = bot.maxHp > 0 ? bot.hp / bot.maxHp : 1;

  // Human-like cadence & inter-skill spacing so bots never dump frame-perfect combos
  const fullSkill1Cd = weapon.skill1.cooldownSec * stats.skill1CooldownMult;
  const fullSkill2Cd = weapon.skill2.cooldownSec * stats.skill2CooldownMult;
  const fullDashCd = ROYALE_DASH_CD * stats.dashCooldownMult;
  const elapsedSinceQ =
    bot.cooldowns.skill1 > 0 ? Math.max(0, fullSkill1Cd - bot.cooldowns.skill1) : Infinity;
  const elapsedSinceE =
    bot.cooldowns.skill2 > 0 ? Math.max(0, fullSkill2Cd - bot.cooldowns.skill2) : Infinity;
  const elapsedSinceDash =
    bot.cooldowns.dash > 0 ? Math.max(0, fullDashCd - bot.cooldowns.dash) : Infinity;
  const recentlyUsedAbility =
    bot.spinTimer > 0 ||
    Math.min(elapsedSinceQ, elapsedSinceE, elapsedSinceDash) < profile.comboSpacingSec;

  const skillCadence =
    0.5 + 0.5 * Math.sin(world.elapsedSec * 1.7 + phaseOffset);
  const allowSkillCast = !recentlyUsedAbility && skillCadence <= profile.skillGate;

  const basicCadence =
    0.5 + 0.5 * Math.sin(world.elapsedSec * 2.1 + phaseOffset * 1.7);
  const allowBasicSwing = basicCadence <= profile.basicDuty;

  let moveX = 0;
  let moveY = 0;
  let aimAngle = bot.aimAngle;
  let basicAttack = false;
  let skill1 = false;
  let skill2 = false;
  let dash = false;
  let overdrive = false;

  // 1. Storm Escape Priority
  const distToStormCenter = Math.hypot(
    bot.x - world.storm.centerX,
    bot.y - world.storm.centerY,
  );
  const stormNeedsEscape =
    distToStormCenter > Math.max(0, world.storm.safeRadius - 85) &&
    (world.storm.damagePerSec > 0 || world.storm.nextShrinkInSec < 12);

  // 2. Find visible enemy targets (strictly honoring stealth bushes!)
  let bestTarget: RoyaleFighterEntity | null = null;
  let bestTargetScore = -Infinity;
  let bestTargetDist = Infinity;

  for (const other of world.fighters) {
    if (other.id === bot.id || !other.alive) continue;
    if (!isFighterVisibleTo(world, other, bot.id)) continue;

    const dist = Math.hypot(other.x - bot.x, other.y - bot.y);
    const isWantedHunt =
      other.isMostWanted &&
      profile.huntMostWantedMinCpRatio !== null &&
      bot.cp >= other.cp * profile.huntMostWantedMinCpRatio &&
      hpRatio >= profile.huntMostWantedMinHpRatio;

    if (dist > profile.sightRange && !isWantedHunt) continue;

    let score = 600 - dist;
    if (other.hp / other.maxHp < 0.35) score += 180;
    if (other.isMostWanted && isWantedHunt) score += 260;
    if (other.cp > bot.cp * 1.35 && hpRatio < 0.55) score -= 220;

    if (score > bestTargetScore) {
      bestTargetScore = score;
      bestTarget = other;
      bestTargetDist = dist;
    }
  }

  // 3. Determine Movement Goal
  if (stormNeedsEscape) {
    const toCenterX = world.storm.centerX - bot.x;
    const toCenterY = world.storm.centerY - bot.y;
    const steered = steerAroundObstacles(
      bot.x,
      bot.y,
      toCenterX,
      toCenterY,
      strafeSign,
    );
    moveX = steered.moveX;
    moveY = steered.moveY;
    aimAngle = Math.atan2(toCenterY, toCenterX);

    if (
      distToStormCenter > world.storm.safeRadius + 20 &&
      bot.cooldowns.dash <= 0
    ) {
      dash = true;
    }
  } else if (
    hpRatio < 0.38 &&
    world.shrineCooldownLeftSec <= 0 &&
    isInsideStorm(world, ROYALE_HEALING_SHRINE.x, ROYALE_HEALING_SHRINE.y, 40) &&
    Math.hypot(ROYALE_HEALING_SHRINE.x - bot.x, ROYALE_HEALING_SHRINE.y - bot.y) <
      850
  ) {
    const dx = ROYALE_HEALING_SHRINE.x - bot.x;
    const dy = ROYALE_HEALING_SHRINE.y - bot.y;
    const steered = steerAroundObstacles(bot.x, bot.y, dx, dy, strafeSign);
    moveX = steered.moveX;
    moveY = steered.moveY;
    aimAngle = Math.atan2(dy, dx);
  } else if (bestTarget !== null) {
    const dx = bestTarget.x - bot.x;
    const dy = bestTarget.y - bot.y;
    const rawAngle = Math.atan2(dy, dx);
    const jitter =
      Math.sin(world.elapsedSec * 5.7 + phaseOffset) * profile.aimJitterRad;
    aimAngle = rawAngle + jitter;

    const idealRange =
      bot.weaponId === 'twin_claws'
        ? 60
        : bot.weaponId === 'frostblade'
          ? 72
          : bot.weaponId === 'titan_shovel'
            ? 84
            : 108; // frost_spear mid-reach melee poke (~100-120px)

    const shouldRetreat =
      hpRatio < 0.28 && bestTarget.hp / bestTarget.maxHp > 0.45;

    if (shouldRetreat) {
      const steered = steerAroundObstacles(bot.x, bot.y, -dx, -dy, strafeSign);
      moveX = steered.moveX;
      moveY = steered.moveY;
      if (bestTargetDist < 170 && bot.cooldowns.dash <= 0 && allowSkillCast) {
        dash = true;
      }
    } else if (bot.weaponId === 'frost_spear' && bestTargetDist < 70 && bot.cooldowns.basic > 0.12) {
      // Subtle melee spear poke-spacing step back toward ~108px
      const spaceX = -dx * 0.55 * profile.kiteFactor - dy * strafeSign * 0.85;
      const spaceY = -dy * 0.55 * profile.kiteFactor + dx * strafeSign * 0.85;
      const steered = steerAroundObstacles(
        bot.x,
        bot.y,
        spaceX,
        spaceY,
        strafeSign,
      );
      moveX = steered.moveX;
      moveY = steered.moveY;
    } else if (bestTargetDist > idealRange) {
      // Approach target aggressively in melee
      const steered = steerAroundObstacles(bot.x, bot.y, dx, dy, strafeSign);
      moveX = steered.moveX;
      moveY = steered.moveY;
      const dashMinDist = bot.weaponId === 'twin_claws' ? 140 : 165;
      const dashMinHp = bot.weaponId === 'twin_claws' ? 0.42 : 0.55;
      if (
        bestTargetDist > dashMinDist &&
        bestTargetDist < 285 &&
        hpRatio > dashMinHp &&
        bot.cooldowns.dash <= 0 &&
        allowSkillCast
      ) {
        dash = true;
      }
    } else {
      // Strafe around ideal melee range
      const strafeFlip = Math.sin(world.elapsedSec * 1.4 + phaseOffset) >= 0 ? 1 : -1;
      const sx = -dy * strafeFlip;
      const sy = dx * strafeFlip;
      const steered = steerAroundObstacles(bot.x, bot.y, sx, sy, strafeSign);
      moveX = steered.moveX;
      moveY = steered.moveY;
    }

    // Combat actions
    const wallBlocked = segmentHitsObstacle(
      bot.x,
      bot.y,
      bestTarget.x,
      bestTarget.y,
    );
    const basicRange = weapon.basic.range * stats.basicRangeMult;

    if (
      allowBasicSwing &&
      bestTargetDist <= basicRange * 1.02 &&
      (bot.weaponId !== 'frost_spear' || !wallBlocked)
    ) {
      basicAttack = true;
    }

    // At most ONE active ability (R / Q / E / combat dash) may fire per tick
    if (allowSkillCast && !dash) {
      // Priority 1: Overdrive (R)
      if (
        bot.overdriveEnergy >= 100 &&
        bot.combos.length > 0 &&
        bot.cooldowns.overdrive <= 0 &&
        bestTargetDist <= 220
      ) {
        overdrive = true;
      } else if (bot.cooldowns.skill1 <= 0) {
        // Priority 2: Skill 1 (Q)
        if (bot.weaponId === 'frostblade' && bestTargetDist <= 125 * stats.skill1AreaMult) {
          skill1 = true;
        } else if (bot.weaponId === 'titan_shovel' && bestTargetDist <= 195) {
          skill1 = true;
        } else if (
          bot.weaponId === 'twin_claws' &&
          bestTargetDist <= 125 * stats.skill1AreaMult
        ) {
          skill1 = true;
        } else if (
          bot.weaponId === 'frost_spear' &&
          bestTargetDist <= 132 * stats.skill1AreaMult
        ) {
          skill1 = true;
        }
      }

      // Priority 3: Skill 2 (E) — only if R and Q did not trigger this tick
      if (!overdrive && !skill1 && bot.cooldowns.skill2 <= 0) {
        if (
          bot.weaponId === 'frostblade' &&
          bestTargetDist >= 75 &&
          bestTargetDist <= 230 * stats.skill2ControlRangeMult &&
          !wallBlocked
        ) {
          skill2 = true;
        } else if (
          bot.weaponId === 'titan_shovel' &&
          bestTargetDist <= 135 * stats.skill2ControlRangeMult
        ) {
          skill2 = true;
        } else if (
          bot.weaponId === 'twin_claws' &&
          bestTargetDist >= 65 &&
          bestTargetDist <= 235 * stats.skill2ControlRangeMult &&
          !wallBlocked
        ) {
          skill2 = true;
        } else if (
          bot.weaponId === 'frost_spear' &&
          bestTargetDist <= 138 * stats.skill2ControlRangeMult
        ) {
          skill2 = true;
        }
      }
    }
  } else {
    // 4. No visible combat target: look for Supply Chest or high-value XP Orbs
    let bestChest = null;
    let bestChestDist = 480;
    for (const chest of world.chests) {
      if (!chest.active || chest.opened) continue;
      if (!isInsideStorm(world, chest.x, chest.y, 40)) continue;
      const dist = Math.hypot(chest.x - bot.x, chest.y - bot.y);
      const priorityDist = chest.tier === 'golden' ? dist * 0.65 : dist;
      if (priorityDist < bestChestDist) {
        bestChestDist = priorityDist;
        bestChest = chest;
      }
    }

    if (bestChest !== null) {
      const dx = bestChest.x - bot.x;
      const dy = bestChest.y - bot.y;
      const dist = Math.hypot(dx, dy);
      aimAngle = Math.atan2(dy, dx);
      const attackDist = bot.weaponId === 'frost_spear' ? 98 : 66;
      if (dist > attackDist) {
        const steered = steerAroundObstacles(bot.x, bot.y, dx, dy, strafeSign);
        moveX = steered.moveX;
        moveY = steered.moveY;
      }
      if (dist <= weapon.basic.range * stats.basicRangeMult + bestChest.radius) {
        basicAttack = true;
        if (allowSkillCast && bot.cooldowns.skill1 <= 0 && dist <= 150) {
          skill1 = true;
        }
      }
    } else {
      // Farm nearest high-value XP orb
      let bestOrb = null;
      let bestOrbScore = -Infinity;
      for (const orb of world.xpOrbs) {
        if (!isInsideStorm(world, orb.x, orb.y, 20)) continue;
        const dist = Math.hypot(orb.x - bot.x, orb.y - bot.y);
        if (dist > 520) continue;
        const kindMult =
          orb.kind === 'soul' ? 2.4 : orb.kind === 'crystal' ? 1.8 : 1.0;
        const score = (orb.xp * kindMult) / (dist + 45);
        if (score > bestOrbScore) {
          bestOrbScore = score;
          bestOrb = orb;
        }
      }

      if (bestOrb !== null) {
        const dx = bestOrb.x - bot.x;
        const dy = bestOrb.y - bot.y;
        const steered = steerAroundObstacles(bot.x, bot.y, dx, dy, strafeSign);
        moveX = steered.moveX;
        moveY = steered.moveY;
        aimAngle = Math.atan2(dy, dx);
      } else {
        // Patrol toward Core Arena or high-XP Ember Mine inside safe radius
        const patrolAngle = world.elapsedSec * 0.22 + phaseOffset;
        const patrolRadius = Math.min(
          Math.max(120, world.storm.safeRadius * 0.52),
          520,
        );
        const anchorX =
          world.elapsedSec < 50
            ? ROYALE_ZONES.crystal_mine.centerX * 0.35 + ROYALE_CENTER * 0.65
            : ROYALE_CENTER;
        const anchorY =
          world.elapsedSec < 50
            ? ROYALE_ZONES.crystal_mine.centerY * 0.35 + ROYALE_CENTER * 0.65
            : ROYALE_CENTER;
        const targetX = anchorX + Math.cos(patrolAngle) * patrolRadius;
        const targetY = anchorY + Math.sin(patrolAngle) * patrolRadius;
        const dx = targetX - bot.x;
        const dy = targetY - bot.y;
        const steered = steerAroundObstacles(bot.x, bot.y, dx, dy, strafeSign);
        moveX = steered.moveX;
        moveY = steered.moveY;
        aimAngle = Math.atan2(dy, dx);
      }
    }
  }

  const effectiveMoveScale = stormNeedsEscape ? 1 : profile.moveScale;
  return {
    moveX: moveX * effectiveMoveScale,
    moveY: moveY * effectiveMoveScale,
    aimAngle,
    basicAttack,
    skill1,
    skill2,
    dash,
    overdrive,
  };
}
