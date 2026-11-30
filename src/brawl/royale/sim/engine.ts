import {
  ROYALE_BASE_HP,
  ROYALE_BASE_MOVE_SPEED,
  ROYALE_COMBOS,
  ROYALE_DASH_CD,
  ROYALE_DASH_DISTANCE,
  ROYALE_DASH_DODGE_SEC,
  ROYALE_FIGHTER_RADIUS,
  ROYALE_LEVEL_HP_BONUS,
  ROYALE_MAX_LEVEL,
  ROYALE_XP_ORB_VALUES,
  getWeaponSpec,
  getXpForNextLevel,
} from './catalog.ts';
import {
  MOST_WANTED_START_SEC,
  MOST_WANTED_WARN_SEC,
  computeCombatPower,
  evaluateMostWanted,
} from './combatPower.ts';
import {
  ROYALE_CENTER,
  ROYALE_CHEST_SPAWNS,
  ROYALE_HEALING_SHRINE,
  ROYALE_ZONES,
  getSpawnPositions,
  getStormState,
  isPointInBush,
  isPointOnIceLake,
  resolveCircleObstacles,
  segmentHitsObstacle,
} from './mapLayout.ts';
import {
  applySkillChoice,
  computeDerivedStats,
  generateSkillOffers,
} from './skills.ts';
import {
  chooseBotSkillOffer,
  computeBotInput,
  isFighterVisibleTo,
} from './botBrain.ts';
import type {
  RoyaleChest,
  RoyaleComboId,
  RoyaleFighterConfig,
  RoyaleFighterEntity,
  RoyaleFighterSummary,
  RoyaleHudLeaderboardEntry,
  RoyaleHudSnapshot,
  RoyaleInput,
  RoyaleMatchResult,
  RoyaleSkillId,
  RoyaleVisualFx,
  RoyaleWorldOptions,
  RoyaleWorldState,
  RoyaleXpOrb,
  RoyaleXpOrbKind,
  RoyaleZoneHazard,
  RoyaleZoneId,
} from './types.ts';

export { isFighterVisibleTo };

const MAX_DT_SEC = 0.05;
const BASE_XP_PICKUP_RADIUS = 56;
const OFFER_TIMEOUT_SEC = 10;
const BOT_PICK_DELAY_SEC = 0.8;
const MAX_XP_ORBS = 80;
const MAX_FX = 48;
const MAX_CHESTS = 10;
const KILL_FEED_TTL_SEC = 3.5;

const WEAPON_COMBO_IDS = new Set<RoyaleComboId>([
  'stormblade',
  'magma_quake',
  'glacial_flurry',
  'thunder_lance',
]);

interface DamageOptions {
  source:
    | 'basic'
    | 'skill1'
    | 'skill2'
    | 'overdrive'
    | 'passive'
    | 'storm'
    | 'burn'
    | 'combo';
  isSkill?: boolean;
  knockback?: number;
  knockbackAngle?: number;
  slowRatio?: number;
  slowDurationSec?: number;
  stunDurationSec?: number;
  freezeDurationSec?: number;
  skipOnHit?: boolean;
}

function nextRandom(world: RoyaleWorldState): number {
  world.rngState = (1664525 * world.rngState + 1013904223) >>> 0;
  return world.rngState / 0x100000000;
}

function nextEntityId(world: RoyaleWorldState, prefix: string): string {
  world.nextEntitySeq += 1;
  return `${prefix}_${world.nextEntitySeq}`;
}

function normalizeAngleDiff(a: number, b: number): number {
  let diff = a - b;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function pushFx(
  world: RoyaleWorldState,
  fx: Omit<RoyaleVisualFx, 'id'>,
): void {
  world.fx.push({
    id: nextEntityId(world, 'fx'),
    ...fx,
  });
  if (world.fx.length > MAX_FX) {
    world.fx.splice(0, world.fx.length - MAX_FX);
  }
}

function spawnXpOrb(
  world: RoyaleWorldState,
  kind: RoyaleXpOrbKind,
  x: number,
  y: number,
  xp: number,
  vx = 0,
  vy = 0,
  healRatio?: number,
): void {
  if (world.xpOrbs.length >= MAX_XP_ORBS) {
    // Evict oldest small/medium orb so soul orbs & crystals always fit
    const evictIdx = world.xpOrbs.findIndex(
      (o) => o.kind === 'small' || o.kind === 'medium',
    );
    if (evictIdx >= 0) {
      world.xpOrbs.splice(evictIdx, 1);
    } else if (kind !== 'soul') {
      return;
    } else {
      world.xpOrbs.shift();
    }
  }

  const radius =
    kind === 'soul' ? 12 : kind === 'crystal' ? 11 : kind === 'medium' ? 9 : 7;
  const resolved = resolveCircleObstacles(x, y, radius);
  const orb: RoyaleXpOrb = {
    id: nextEntityId(world, 'orb'),
    kind,
    x: resolved.x,
    y: resolved.y,
    vx,
    vy,
    xp,
    radius,
    createdAt: world.elapsedSec,
  };
  if (healRatio !== undefined) {
    orb.healRatio = healRatio;
  }
  world.xpOrbs.push(orb);
}

function spawnZoneXpOrb(world: RoyaleWorldState, zoneId: RoyaleZoneId): void {
  const zone = ROYALE_ZONES[zoneId];
  const angle = nextRandom(world) * Math.PI * 2;
  const dist = Math.sqrt(nextRandom(world)) * (zone.radius * 0.84);
  const x = zone.centerX + Math.cos(angle) * dist;
  const y = zone.centerY + Math.sin(angle) * dist;

  // Respect current storm radius for periodic spawns
  const stormDist = Math.hypot(
    x - world.storm.centerX,
    y - world.storm.centerY,
  );
  if (stormDist > Math.max(80, world.storm.safeRadius - 40)) {
    const fallbackAngle = nextRandom(world) * Math.PI * 2;
    const fallbackDist =
      Math.sqrt(nextRandom(world)) * Math.max(60, world.storm.safeRadius * 0.72);
    const fx = world.storm.centerX + Math.cos(fallbackAngle) * fallbackDist;
    const fy = world.storm.centerY + Math.sin(fallbackAngle) * fallbackDist;
    const roll = nextRandom(world);
    const kind: RoyaleXpOrbKind =
      roll < 0.2 ? 'crystal' : roll < 0.65 ? 'medium' : 'small';
    const xp =
      kind === 'crystal'
        ? ROYALE_XP_ORB_VALUES.crystal
        : kind === 'medium'
          ? ROYALE_XP_ORB_VALUES.medium
          : ROYALE_XP_ORB_VALUES.small;
    spawnXpOrb(world, kind, fx, fy, xp);
    return;
  }

  const roll = nextRandom(world);
  let kind: RoyaleXpOrbKind = 'small';
  if (zoneId === 'crystal_mine' || zoneId === 'core_arena') {
    kind = roll < 0.34 ? 'crystal' : roll < 0.8 ? 'medium' : 'small';
  } else {
    kind = roll < 0.1 ? 'crystal' : roll < 0.45 ? 'medium' : 'small';
  }

  const xp =
    kind === 'crystal'
      ? ROYALE_XP_ORB_VALUES.crystal
      : kind === 'medium'
        ? ROYALE_XP_ORB_VALUES.medium
        : ROYALE_XP_ORB_VALUES.small;
  spawnXpOrb(world, kind, x, y, xp);
}

function createInitialChests(): RoyaleChest[] {
  return ROYALE_CHEST_SPAWNS.map((spawn) => {
    const isGolden = spawn.tier === 'golden';
    const maxHp = isGolden ? 240 : 140;
    return {
      id: spawn.id,
      tier: spawn.tier,
      x: spawn.x,
      y: spawn.y,
      radius: isGolden ? 30 : 24,
      hp: maxHp,
      maxHp,
      xpBurst: isGolden ? 320 : ROYALE_XP_ORB_VALUES.chest,
      healRatio: isGolden ? 0.45 : 0.3,
      opened: false,
      spawnAtSec: spawn.spawnAtSec,
      active: spawn.spawnAtSec <= 0,
    };
  });
}

function refreshFighterCp(fighter: RoyaleFighterEntity): void {
  fighter.cp = computeCombatPower(fighter);
  fighter.peakCp = Math.max(fighter.peakCp, fighter.cp);
}

/**
 * Creates a fresh deterministic PAWS Arena: Weapon Royale world state.
 */
export function createRoyaleWorld(
  configs: RoyaleFighterConfig[],
  options?: RoyaleWorldOptions,
): RoyaleWorldState {
  const spawns = getSpawnPositions(configs.length);
  const defaultDifficulty = options?.difficulty ?? 'medium';

  const fighters: RoyaleFighterEntity[] = configs.map((cfg, idx) => {
    const spawn = spawns[idx] ?? {
      x: ROYALE_CENTER,
      y: ROYALE_CENTER,
      aimAngle: 0,
    };
    const entity: RoyaleFighterEntity = {
      id: cfg.id,
      name: cfg.name,
      animal: cfg.animal,
      weaponId: cfg.weaponId,
      isBot: cfg.isBot,
      difficulty: cfg.difficulty ?? defaultDifficulty,
      botTakeover: false,
      lastHumanInputAt: 0,

      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      radius: ROYALE_FIGHTER_RADIUS,
      aimAngle: spawn.aimAngle,
      alive: true,
      eliminatedAt: null,
      placement: null,

      hp: ROYALE_BASE_HP,
      maxHp: ROYALE_BASE_HP,
      shield: 0,
      maxShield: 0,
      lastDamagedAt: -999,

      level: 1,
      xp: 0,
      totalXp: 0,
      kills: 0,
      damageDealt: 0,
      cp: 0,
      peakCp: 0,

      skills: {},
      combos: [],
      pendingOffers: [],
      queuedLevelUps: 0,
      offerExpiresAt: null,
      overdriveEnergy: 0,

      isMostWanted: false,
      inBush: isPointInBush(spawn.x, spawn.y),
      revealedUntil: 0,

      cooldowns: {
        basic: 0,
        skill1: 0,
        skill2: 0,
        dash: 0,
        overdrive: 0,
      },
      basicHitStep: 0,
      lastBasicAt: -999,

      frozenUntil: 0,
      frostStacks: 0,
      frostStackExpiresAt: 0,
      stunnedUntil: 0,
      slowUntil: 0,
      slowRatio: 0,
      burnUntil: 0,
      burnDps: 0,
      burnOwnerId: null,
      speedBoostUntil: 0,
      speedBoostRatio: 0,
      silenceDashUntil: 0,
      invulnUntil: 0,
      stealthShimmerUntil: 0,
      vampRageUntil: 0,
      lastAegisTickAt: -999,

      weaponSwingTimer: 0,
      spinTimer: 0,
      dashTimer: 0,
      dashVx: 0,
      dashVy: 0,
      hitFlashTimer: 0,
      walkPhase: 0,
    };
    refreshFighterCp(entity);
    return entity;
  });

  const seed = ((options?.seed ?? 20261129) >>> 0) || 1;
  const world: RoyaleWorldState = {
    phase: 'fighting',
    tick: 0,
    elapsedSec: 0,
    countdownSec: 0,
    fighters,
    projectiles: [],
    xpOrbs: [],
    chests: createInitialChests(),
    hazards: [],
    decoys: [],
    fx: [],
    killFeed: [],
    storm: getStormState(0),
    mostWantedId: null,
    mostWantedWarned: false,
    mostWantedRevealed: false,
    shrineCooldownLeftSec: 0,
    winnerId: null,
    alertBanner: null,
    nextEntitySeq: 0,
    rngState: seed,
  };

  // Seed initial XP orbs across the 5 tactical zones (denser in Ember Crystal Mine & Core Arena)
  const zoneCounts: Array<[RoyaleZoneId, number]> = [
    ['pine_woods', 6],
    ['ice_ruins', 6],
    ['slip_lake', 5],
    ['crystal_mine', 12],
    ['core_arena', 9],
  ];
  for (const [zoneId, count] of zoneCounts) {
    for (let i = 0; i < count; i++) {
      spawnZoneXpOrb(world, zoneId);
    }
  }

  return world;
}

function getFighterById(
  world: RoyaleWorldState,
  id: string | null,
): RoyaleFighterEntity | null {
  if (!id) return null;
  for (const fighter of world.fighters) {
    if (fighter.id === id) return fighter;
  }
  return null;
}

function openNextSkillOfferIfNeeded(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
): void {
  if (!fighter.alive) return;
  if (fighter.pendingOffers.length > 0 || fighter.queuedLevelUps <= 0) return;

  const offers = generateSkillOffers(fighter, () => nextRandom(world));
  if (offers.length === 0) {
    fighter.queuedLevelUps = 0;
    return;
  }

  fighter.pendingOffers = offers;
  fighter.queuedLevelUps -= 1;
  fighter.offerExpiresAt = world.elapsedSec + OFFER_TIMEOUT_SEC;
}

/**
 * Applies a fighter's skill choice from their currently active `pendingOffers`.
 */
export function applyPlayerSkillPick(
  world: RoyaleWorldState,
  fighterId: string,
  skillId: RoyaleSkillId,
): boolean {
  const fighter = getFighterById(world, fighterId);
  if (!fighter || !fighter.alive) return false;

  const offerExists = fighter.pendingOffers.some((o) => o.skillId === skillId);
  if (!offerExists) return false;

  const result = applySkillChoice(fighter, skillId);
  if (!result.applied) return false;

  fighter.pendingOffers = [];
  fighter.offerExpiresAt = null;

  // Immediate Aegis shield refresh if out of combat when picking passive_aegis
  if (skillId === 'passive_aegis') {
    const stats = computeDerivedStats(fighter);
    const aegisCap = Math.round(fighter.maxHp * stats.aegisShieldRatio);
    fighter.maxShield = Math.max(aegisCap, fighter.shield);
    if (world.elapsedSec - fighter.lastDamagedAt >= stats.aegisRegenIntervalSec) {
      fighter.shield = Math.max(fighter.shield, aegisCap);
      fighter.lastAegisTickAt = world.elapsedSec;
    }
  }

  if (result.unlockedCombos.length > 0) {
    const combo = ROYALE_COMBOS[result.unlockedCombos[0]];
    pushFx(world, {
      kind: 'combo_unlock',
      x: fighter.x,
      y: fighter.y,
      radius: 90,
      remainingSec: 0.9,
      durationSec: 0.9,
      color: combo.accentColor,
      text: `${combo.icon} ${combo.name}`,
    });
    if (!fighter.isBot) {
      world.alertBanner = {
        text: `⚡ HỢP KÍCH KÍCH HOẠT: ${combo.icon} ${combo.name}!`,
        tone: 'combo',
        expiresAt: world.elapsedSec + 3.5,
      };
    }
  }

  openNextSkillOfferIfNeeded(world, fighter);
  return true;
}

function grantXpToFighter(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
  rawXp: number,
): void {
  if (!fighter.alive || rawXp <= 0) return;

  const stats = computeDerivedStats(fighter);
  const gained = Math.max(1, Math.round(rawXp * stats.xpGainMult));
  fighter.xp += gained;
  fighter.totalXp += gained;
  fighter.overdriveEnergy = Math.min(
    100,
    fighter.overdriveEnergy +
      Math.min(18, gained * 0.14) * stats.overdriveChargeMult,
  );

  let leveledUp = false;
  while (fighter.level < ROYALE_MAX_LEVEL) {
    const needed = getXpForNextLevel(fighter.level);
    if (needed <= 0 || fighter.xp < needed) break;

    fighter.xp -= needed;
    fighter.level += 1;
    fighter.maxHp += ROYALE_LEVEL_HP_BONUS;
    fighter.hp = Math.min(fighter.maxHp, fighter.hp + ROYALE_LEVEL_HP_BONUS);
    fighter.queuedLevelUps += 1;
    leveledUp = true;
  }

  if (leveledUp) {
    refreshFighterCp(fighter);
    pushFx(world, {
      kind: 'level_up',
      x: fighter.x,
      y: fighter.y,
      radius: 68,
      remainingSec: 0.7,
      durationSec: 0.7,
      color: '#FACC15',
      text: `LV.${fighter.level}!`,
    });
    openNextSkillOfferIfNeeded(world, fighter);
  }
}

function damageChest(
  world: RoyaleWorldState,
  chest: RoyaleChest,
  amount: number,
): void {
  if (!chest.active || chest.opened || amount <= 0) return;

  chest.hp = Math.max(0, chest.hp - amount);
  pushFx(world, {
    kind: 'hit_spark',
    x: chest.x,
    y: chest.y,
    radius: 22,
    remainingSec: 0.22,
    durationSec: 0.22,
    color: chest.tier === 'golden' ? '#FACC15' : '#38BDF8',
  });

  if (chest.hp > 0) return;

  chest.opened = true;
  chest.active = false;

  const orbCount = chest.tier === 'golden' ? 6 : 4;
  const baseXp = Math.floor(chest.xpBurst / orbCount);
  let remainder = chest.xpBurst - baseXp * orbCount;
  for (let i = 0; i < orbCount; i++) {
    const xp = baseXp + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    const angle = (i * Math.PI * 2) / orbCount + nextRandom(world) * 0.4;
    const dist = 24 + nextRandom(world) * 26;
    spawnXpOrb(
      world,
      chest.tier === 'golden' ? 'crystal' : 'medium',
      chest.x + Math.cos(angle) * dist,
      chest.y + Math.sin(angle) * dist,
      xp,
      Math.cos(angle) * 55,
      Math.sin(angle) * 55,
      i === 0 ? chest.healRatio : undefined,
    );
  }

  pushFx(world, {
    kind: 'explosion',
    x: chest.x,
    y: chest.y,
    radius: chest.tier === 'golden' ? 88 : 64,
    remainingSec: 0.45,
    durationSec: 0.45,
    color: chest.tier === 'golden' ? '#FACC15' : '#38BDF8',
  });
}

function applySlow(
  world: RoyaleWorldState,
  target: RoyaleFighterEntity,
  ratio: number,
  durationSec: number,
): void {
  if (ratio <= 0 || durationSec <= 0) return;
  const nextUntil = world.elapsedSec + durationSec;
  if (world.elapsedSec >= target.slowUntil || ratio >= target.slowRatio) {
    target.slowRatio = Math.min(0.75, ratio);
    target.slowUntil = Math.max(target.slowUntil, nextUntil);
  }
}

function handleFighterElimination(
  world: RoyaleWorldState,
  victim: RoyaleFighterEntity,
  killer: RoyaleFighterEntity | null,
  source: DamageOptions['source'],
): void {
  const aliveBefore = world.fighters.filter((f) => f.alive).length;
  victim.alive = false;
  victim.hp = 0;
  victim.shield = 0;
  victim.eliminatedAt = world.elapsedSec;
  victim.placement = aliveBefore;

  const wasMostWanted = victim.isMostWanted;
  victim.isMostWanted = false;
  if (world.mostWantedId === victim.id) {
    world.mostWantedId = null;
  }

  // passive_blaze death explosion on burning victims
  if (world.elapsedSec < victim.burnUntil && victim.burnOwnerId) {
    const burnOwner = getFighterById(world, victim.burnOwnerId);
    const blazeDmg = burnOwner
      ? computeDerivedStats(burnOwner).blazeDeathExplosionDamage
      : 70;
    if (blazeDmg > 0) {
      pushFx(world, {
        kind: 'explosion',
        x: victim.x,
        y: victim.y,
        radius: 120,
        remainingSec: 0.45,
        durationSec: 0.45,
        color: '#F97316',
      });
      for (const other of world.fighters) {
        if (!other.alive || other.id === victim.id || other.id === burnOwner?.id) {
          continue;
        }
        if (Math.hypot(other.x - victim.x, other.y - victim.y) <= 120 + other.radius) {
          applyDamage(world, burnOwner, other, blazeDmg, {
            source: 'passive',
            skipOnHit: true,
          });
        }
      }
    }
  }

  // Drop golden Soul Orbs: 100% XP for Most Wanted, 60% XP (min 90) for normal fighters
  const dropXp = wasMostWanted
    ? Math.max(120, Math.round(victim.totalXp * 1.0))
    : Math.max(90, Math.round(victim.totalXp * 0.6));
  const orbCount = 5 + Math.floor(nextRandom(world) * 4); // 5..8 orbs
  const baseXp = Math.floor(dropXp / orbCount);
  let remainder = dropXp - baseXp * orbCount;

  for (let i = 0; i < orbCount; i++) {
    const xp = baseXp + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    const angle = (i * Math.PI * 2) / orbCount + nextRandom(world) * 0.35;
    const dist = 28 + nextRandom(world) * 28;
    spawnXpOrb(
      world,
      'soul',
      victim.x + Math.cos(angle) * dist,
      victim.y + Math.sin(angle) * dist,
      xp,
      Math.cos(angle) * 45,
      Math.sin(angle) * 45,
    );
  }

  // Killer rewards
  if (killer && killer.id !== victim.id && killer.alive) {
    killer.kills += 1;
    const healRatio = wasMostWanted ? 0.5 : 0.25;
    killer.hp = Math.min(killer.maxHp, killer.hp + killer.maxHp * healRatio);
    refreshFighterCp(killer);

    pushFx(world, {
      kind: 'heal_ring',
      x: killer.x,
      y: killer.y,
      radius: 56,
      remainingSec: 0.45,
      durationSec: 0.45,
      color: '#4ADE80',
    });

    if (wasMostWanted) {
      killer.queuedLevelUps += 1;
      openNextSkillOfferIfNeeded(world, killer);
      world.alertBanner = {
        text: `👑 ${killer.name} HẠ GỤC KẺ MẠNH NHẤT! +100% XP & +1 Lần Chọn Kỹ Năng!`,
        tone: 'combo',
        expiresAt: world.elapsedSec + 4.5,
      };
    }
  }

  const cause: 'weapon' | 'storm' | 'burn' | 'combo' =
    source === 'storm'
      ? 'storm'
      : source === 'burn'
        ? 'burn'
        : source === 'combo' || source === 'overdrive'
          ? 'combo'
          : 'weapon';

  world.killFeed.unshift({
    id: nextEntityId(world, 'kf'),
    killerId: killer && killer.id !== victim.id ? killer.id : null,
    killerName:
      killer && killer.id !== victim.id
        ? killer.name
        : source === 'storm'
          ? 'Bão Tuyết'
          : 'Đấu Trường',
    killerAnimal: killer && killer.id !== victim.id ? killer.animal : null,
    victimId: victim.id,
    victimName: victim.name,
    victimAnimal: victim.animal,
    wasMostWanted,
    cause,
    timestampSec: world.elapsedSec,
  });
  if (world.killFeed.length > 8) {
    world.killFeed.length = 8;
  }

  pushFx(world, {
    kind: 'explosion',
    x: victim.x,
    y: victim.y,
    radius: wasMostWanted ? 115 : 75,
    remainingSec: 0.55,
    durationSec: 0.55,
    color: wasMostWanted ? '#FACC15' : '#FB7185',
  });
}

function applyDamage(
  world: RoyaleWorldState,
  attacker: RoyaleFighterEntity | null,
  victim: RoyaleFighterEntity,
  rawDamage: number,
  options: DamageOptions,
): number {
  if (!victim.alive || rawDamage <= 0) return 0;

  // Brief dodge window during Dash ignores combat hits (not storm/burn)
  if (
    options.source !== 'storm' &&
    options.source !== 'burn' &&
    world.elapsedSec < victim.invulnUntil
  ) {
    return 0;
  }

  let dmg = rawDamage;
  const attackerStats = attacker ? computeDerivedStats(attacker) : null;

  if (attacker && attackerStats && attacker.id !== victim.id) {
    if (attackerStats.higherCpBonusDamageRatio > 0 && victim.cp > attacker.cp) {
      dmg *= 1 + attackerStats.higherCpBonusDamageRatio;
    }
    if (attackerStats.mostWantedBonusDamageRatio > 0 && victim.isMostWanted) {
      dmg *= 1 + attackerStats.mostWantedBonusDamageRatio;
    }
  }

  const isContinuous = options.source === 'storm' || options.source === 'burn';
  const finalDamage = isContinuous ? dmg : Math.max(1, Math.round(dmg));

  // Shield absorption
  const hadShield = victim.shield > 0;
  let remaining = finalDamage;
  if (victim.shield > 0) {
    const absorbed = Math.min(victim.shield, remaining);
    victim.shield -= absorbed;
    remaining -= absorbed;
  }

  // Combo immortal_fury: shield break triggers knockback wave + 3s 2x lifesteal
  if (
    hadShield &&
    victim.shield <= 0 &&
    victim.combos.includes('immortal_fury')
  ) {
    victim.vampRageUntil = Math.max(victim.vampRageUntil, world.elapsedSec + 3);
    pushFx(world, {
      kind: 'shield_break',
      x: victim.x,
      y: victim.y,
      radius: 150,
      remainingSec: 0.45,
      durationSec: 0.45,
      color: '#FB7185',
    });
    for (const enemy of world.fighters) {
      if (!enemy.alive || enemy.id === victim.id) continue;
      const dx = enemy.x - victim.x;
      const dy = enemy.y - victim.y;
      const dist = Math.hypot(dx, dy);
      if (dist <= 150 + enemy.radius) {
        const angle = dist > 1e-4 ? Math.atan2(dy, dx) : 0;
        applyDamage(world, victim, enemy, 38, {
          source: 'combo',
          knockback: 220,
          knockbackAngle: angle,
          skipOnHit: true,
        });
      }
    }
  }

  if (remaining > 0) {
    victim.hp = Math.max(0, victim.hp - remaining);
  }

  if (!isContinuous) {
    victim.hitFlashTimer = 0.14;
    victim.lastDamagedAt = world.elapsedSec;
    victim.revealedUntil = Math.max(
      victim.revealedUntil,
      world.elapsedSec + 1.2,
    );
    pushFx(world, {
      kind: 'hit_spark',
      x: victim.x,
      y: victim.y,
      radius: 24,
      remainingSec: 0.2,
      durationSec: 0.2,
      color: '#FFFFFF',
    });
    pushFx(world, {
      kind: 'floating_text',
      x: victim.x,
      y: victim.y - 24,
      radius: 16,
      remainingSec: 0.55,
      durationSec: 0.55,
      color: victim.isMostWanted ? '#FACC15' : '#F8FAFC',
      text: `-${Math.round(finalDamage)}`,
    });
  } else if (options.source === 'burn') {
    victim.lastDamagedAt = world.elapsedSec;
  }

  // Attacker credit, Overdrive charge, Omnivamp & On-Hit Passives
  if (attacker && attackerStats && attacker.id !== victim.id) {
    attacker.damageDealt += finalDamage;
    if (!isContinuous) {
      attacker.revealedUntil = Math.max(
        attacker.revealedUntil,
        world.elapsedSec + 1.2,
      );
      if (options.source !== 'overdrive') {
        attacker.overdriveEnergy = Math.min(
          100,
          attacker.overdriveEnergy +
            finalDamage * 0.22 * attackerStats.overdriveChargeMult,
        );
      }
    }

    // passive_vamp omnivamp
    if (attackerStats.omnivampRatio > 0 && attacker.alive && options.source !== 'burn') {
      const vampMult = world.elapsedSec < attacker.vampRageUntil ? 2 : 1;
      const heal = finalDamage * attackerStats.omnivampRatio * vampMult;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + heal);
    }

    if (!options.skipOnHit && !isContinuous) {
      // passive_frost
      if (attackerStats.frostSlowRatio > 0) {
        applySlow(world, victim, attackerStats.frostSlowRatio, 1.4);
        if (world.elapsedSec >= victim.frostStackExpiresAt) {
          victim.frostStacks = 0;
        }
        victim.frostStacks += 1;
        victim.frostStackExpiresAt = world.elapsedSec + 3.0;
        if (
          attackerStats.frostFreezeStacks > 0 &&
          victim.frostStacks >= attackerStats.frostFreezeStacks
        ) {
          victim.frostStacks = 0;
          victim.frozenUntil = Math.max(
            victim.frozenUntil,
            world.elapsedSec + attackerStats.frostFreezeDurationSec,
          );
        }
      }

      // king_slayer heavy cripple slow vs Most Wanted
      if (attackerStats.kingSlayerSlowRatio > 0 && victim.isMostWanted) {
        applySlow(world, victim, attackerStats.kingSlayerSlowRatio, 1.6);
      }

      // passive_blaze burn DoT
      if (attackerStats.blazeBurnDps > 0) {
        victim.burnUntil = Math.max(
          victim.burnUntil,
          world.elapsedSec + attackerStats.blazeBurnDurationSec,
        );
        victim.burnDps = Math.max(victim.burnDps, attackerStats.blazeBurnDps);
        victim.burnOwnerId = attacker.id;
      }

      // passive_volt chain lightning on skills
      if (options.isSkill && attackerStats.voltChainTargets > 0) {
        const candidates = world.fighters
          .filter(
            (other) =>
              other.alive &&
              other.id !== attacker.id &&
              other.id !== victim.id &&
              Math.hypot(other.x - victim.x, other.y - victim.y) <= 230,
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x - victim.x, a.y - victim.y) -
              Math.hypot(b.x - victim.x, b.y - victim.y),
          )
          .slice(0, attackerStats.voltChainTargets);

        let prevX = victim.x;
        let prevY = victim.y;
        for (const chainTarget of candidates) {
          pushFx(world, {
            kind: 'lightning_arc',
            x: prevX,
            y: prevY,
            tx: chainTarget.x,
            ty: chainTarget.y,
            radius: 16,
            remainingSec: 0.25,
            durationSec: 0.25,
            color: '#38BDF8',
          });
          applyDamage(world, attacker, chainTarget, attackerStats.voltChainDamage, {
            source: options.source === 'overdrive' ? 'overdrive' : 'passive',
            skipOnHit: true,
          });
          prevX = chainTarget.x;
          prevY = chainTarget.y;
        }
      }
    }
  }

  // CC & Knockback
  if (options.slowRatio && options.slowDurationSec) {
    applySlow(world, victim, options.slowRatio, options.slowDurationSec);
  }
  if (options.stunDurationSec && options.stunDurationSec > 0) {
    victim.stunnedUntil = Math.max(
      victim.stunnedUntil,
      world.elapsedSec + options.stunDurationSec,
    );
  }
  if (options.freezeDurationSec && options.freezeDurationSec > 0) {
    victim.frozenUntil = Math.max(
      victim.frozenUntil,
      world.elapsedSec + options.freezeDurationSec,
    );
  }
  if (options.knockback && options.knockback > 0 && victim.hp > 0) {
    const angle = options.knockbackAngle ?? 0;
    const pushDist = options.knockback * 0.28;
    const resolved = resolveCircleObstacles(
      victim.x + Math.cos(angle) * pushDist,
      victim.y + Math.sin(angle) * pushDist,
      victim.radius,
    );
    victim.x = resolved.x;
    victim.y = resolved.y;
  }

  if (victim.hp <= 0 && victim.alive) {
    handleFighterElimination(world, victim, attacker, options.source);
  }

  return finalDamage;
}

function triggerMistAssassinRefund(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
): void {
  if (!fighter.combos.includes('mist_assassin')) return;
  fighter.cooldowns.skill2 *= 0.5;
  fighter.speedBoostUntil = Math.max(
    fighter.speedBoostUntil,
    world.elapsedSec + 1.0,
  );
  fighter.speedBoostRatio = Math.max(fighter.speedBoostRatio, 0.38);
}

function performMeleeArcHit(
  world: RoyaleWorldState,
  attacker: RoyaleFighterEntity,
  range: number,
  arcRad: number,
  damage: number,
  options: DamageOptions,
): number {
  const halfArc = arcRad * 0.5;
  let hitCount = 0;

  for (const enemy of world.fighters) {
    if (!enemy.alive || enemy.id === attacker.id) continue;
    const dx = enemy.x - attacker.x;
    const dy = enemy.y - attacker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > range + enemy.radius) continue;

    const angleTo = Math.atan2(dy, dx);
    if (dist > enemy.radius && Math.abs(normalizeAngleDiff(angleTo, attacker.aimAngle)) > halfArc) {
      continue;
    }

    const dealt = applyDamage(world, attacker, enemy, damage, {
      ...options,
      knockbackAngle: angleTo,
    });
    if (dealt > 0) hitCount += 1;
  }

  for (const chest of world.chests) {
    if (!chest.active || chest.opened) continue;
    const dx = chest.x - attacker.x;
    const dy = chest.y - attacker.y;
    const dist = Math.hypot(dx, dy);
    if (dist > range + chest.radius) continue;
    const angleTo = Math.atan2(dy, dx);
    if (Math.abs(normalizeAngleDiff(angleTo, attacker.aimAngle)) <= halfArc + 0.25) {
      damageChest(world, chest, damage);
    }
  }

  return hitCount;
}

function performSpearThrustHit(
  world: RoyaleWorldState,
  attacker: RoyaleFighterEntity,
  range: number,
  halfWidth: number,
  damage: number,
  options: DamageOptions,
): { hitCount: number; actualRange: number } {
  const ux = Math.cos(attacker.aimAngle);
  const uy = Math.sin(attacker.aimAngle);

  // Trace thrust line in fine steps so solid walls block piercing reach
  const traceStep = 6;
  let actualRange = range;
  let prevX = attacker.x;
  let prevY = attacker.y;
  for (let d = traceStep; d <= range; d += traceStep) {
    const nx = attacker.x + ux * d;
    const ny = attacker.y + uy * d;
    if (segmentHitsObstacle(prevX, prevY, nx, ny)) {
      actualRange = Math.max(0, d - traceStep);
      break;
    }
    prevX = nx;
    prevY = ny;
  }
  if (actualRange === range) {
    const endX = attacker.x + ux * range;
    const endY = attacker.y + uy * range;
    if (segmentHitsObstacle(prevX, prevY, endX, endY)) {
      actualRange = Math.max(0, Math.floor(range / traceStep) * traceStep);
    }
  }

  let hitCount = 0;

  for (const enemy of world.fighters) {
    if (!enemy.alive || enemy.id === attacker.id) continue;
    const dx = enemy.x - attacker.x;
    const dy = enemy.y - attacker.y;
    const along = dx * ux + dy * uy;
    if (along < -enemy.radius * 0.5 || along > actualRange + enemy.radius) {
      continue;
    }
    const perp = Math.abs(-dx * uy + dy * ux);
    if (perp > halfWidth + enemy.radius) continue;
    if (segmentHitsObstacle(attacker.x, attacker.y, enemy.x, enemy.y)) {
      continue;
    }

    const dealt = applyDamage(world, attacker, enemy, damage, {
      ...options,
      knockbackAngle: attacker.aimAngle,
    });
    if (dealt > 0) hitCount += 1;
  }

  for (const chest of world.chests) {
    if (!chest.active || chest.opened) continue;
    const dx = chest.x - attacker.x;
    const dy = chest.y - attacker.y;
    const along = dx * ux + dy * uy;
    if (along < -chest.radius * 0.5 || along > actualRange + chest.radius) {
      continue;
    }
    const perp = Math.abs(-dx * uy + dy * ux);
    if (perp > halfWidth + chest.radius) continue;
    if (segmentHitsObstacle(attacker.x, attacker.y, chest.x, chest.y)) {
      continue;
    }
    damageChest(world, chest, damage);
  }

  return { hitCount, actualRange };
}

function executeFrostbladeSpinTick(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
  isSuperCyclone: boolean,
): void {
  const weapon = getWeaponSpec('frostblade');
  const stats = computeDerivedStats(fighter);
  const radius =
    (weapon.skill1.radius ?? 115) *
    stats.skill1AreaMult *
    (isSuperCyclone ? 1.25 : 1);
  const tickDmg =
    (weapon.skill1.tickDamage ?? 22) *
    stats.skill1DamageMult *
    (isSuperCyclone ? 1.25 : 1);

  pushFx(world, {
    kind: 'spin_ring',
    x: fighter.x,
    y: fighter.y,
    radius,
    remainingSec: 0.22,
    durationSec: 0.22,
    color: isSuperCyclone ? '#FACC15' : '#38BDF8',
  });

  for (const enemy of world.fighters) {
    if (!enemy.alive || enemy.id === fighter.id) continue;
    const dist = Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y);
    if (dist <= radius + enemy.radius) {
      applyDamage(world, fighter, enemy, tickDmg, {
        source: isSuperCyclone ? 'overdrive' : 'skill1',
        isSkill: true,
      });
    }
  }

  for (const chest of world.chests) {
    if (!chest.active || chest.opened) continue;
    if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= radius + chest.radius) {
      damageChest(world, chest, tickDmg);
    }
  }

  // Combo stormblade: calls lightning bolts onto nearby enemies during spin
  if (fighter.combos.includes('stormblade')) {
    const boltLimit = isSuperCyclone ? 4 : 2;
    const boltRange = radius + 85;
    const boltDamage = (isSuperCyclone ? 38 : 26) * stats.skill1DamageMult;
    const targets = world.fighters
      .filter(
        (e) =>
          e.alive &&
          e.id !== fighter.id &&
          Math.hypot(e.x - fighter.x, e.y - fighter.y) <= boltRange,
      )
      .slice(0, boltLimit);

    for (const target of targets) {
      pushFx(world, {
        kind: 'lightning_arc',
        x: fighter.x,
        y: fighter.y,
        tx: target.x,
        ty: target.y,
        radius: 18,
        remainingSec: 0.26,
        durationSec: 0.26,
        color: '#38BDF8',
      });
      applyDamage(world, fighter, target, boltDamage, {
        source: isSuperCyclone ? 'overdrive' : 'combo',
        skipOnHit: true,
      });
    }

    // Even if no enemies in range, emit a visible crackling storm bolt FX
    if (targets.length === 0) {
      const boltAngle = nextRandom(world) * Math.PI * 2;
      pushFx(world, {
        kind: 'lightning_arc',
        x: fighter.x,
        y: fighter.y,
        tx: fighter.x + Math.cos(boltAngle) * radius,
        ty: fighter.y + Math.sin(boltAngle) * radius,
        radius: 16,
        remainingSec: 0.22,
        durationSec: 0.22,
        color: '#38BDF8',
      });
    }
  }
}

function triggerBasicAttack(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
): void {
  const weapon = getWeaponSpec(fighter.weaponId);
  const stats = computeDerivedStats(fighter);

  if (world.elapsedSec - fighter.lastBasicAt > 1.8) {
    fighter.basicHitStep = 0;
  }
  const stepIdx = fighter.basicHitStep % 3;
  const isThirdHit = stepIdx === 2;
  fighter.basicHitStep = (stepIdx + 1) % 3;
  fighter.lastBasicAt = world.elapsedSec;

  fighter.cooldowns.basic = weapon.basic.cooldownSec / stats.attackSpeedMult;
  fighter.weaponSwingTimer = 0.22;
  fighter.revealedUntil = Math.max(fighter.revealedUntil, world.elapsedSec + 1.2);

  if (fighter.weaponId === 'frostblade') {
    const baseDmg = weapon.basic.comboDamages?.[stepIdx] ?? weapon.basic.damage;
    const range = weapon.basic.range * stats.basicRangeMult;
    const arc = weapon.basic.arcRad ?? Math.PI * 0.72;
    performMeleeArcHit(world, fighter, range, arc, baseDmg, {
      source: 'basic',
    });
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: range,
      angle: fighter.aimAngle,
      remainingSec: 0.18,
      durationSec: 0.18,
      color: isThirdHit ? '#7DD3FC' : weapon.accentColor,
    });
  } else if (fighter.weaponId === 'titan_shovel') {
    const range = weapon.basic.range * stats.basicRangeMult;
    const arc = weapon.basic.arcRad ?? Math.PI * 0.85;
    performMeleeArcHit(world, fighter, range, arc, weapon.basic.damage, {
      source: 'basic',
      knockback: weapon.basic.knockback ?? 160,
    });
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: range,
      angle: fighter.aimAngle,
      remainingSec: 0.22,
      durationSec: 0.22,
      color: weapon.accentColor,
    });
  } else if (fighter.weaponId === 'twin_claws') {
    const baseDmg = weapon.basic.comboDamages?.[stepIdx] ?? weapon.basic.damage;
    const range = weapon.basic.range * stats.basicRangeMult;
    const arc = weapon.basic.arcRad ?? Math.PI * 0.65;
    performMeleeArcHit(world, fighter, range, arc, baseDmg, {
      source: 'basic',
    });
    const slashColor = isThirdHit ? '#FBCFE8' : weapon.accentColor;
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: range,
      angle: fighter.aimAngle - 0.14,
      remainingSec: 0.14,
      durationSec: 0.14,
      color: slashColor,
    });
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: range * 0.92,
      angle: fighter.aimAngle + 0.14,
      remainingSec: 0.14,
      durationSec: 0.14,
      color: '#F9A8D4',
    });
  } else {
    // frost_spear piercing melee thrust (blocked by solid walls)
    const range = weapon.basic.range * stats.basicRangeMult;
    const halfWidth = weapon.basic.lineHalfWidth ?? 22;
    const { actualRange } = performSpearThrustHit(
      world,
      fighter,
      range,
      halfWidth,
      weapon.basic.damage,
      { source: 'basic' },
    );
    const tipX = fighter.x + Math.cos(fighter.aimAngle) * Math.max(18, actualRange);
    const tipY = fighter.y + Math.sin(fighter.aimAngle) * Math.max(18, actualRange);
    pushFx(world, {
      kind: 'slash',
      x: fighter.x + Math.cos(fighter.aimAngle) * 12,
      y: fighter.y + Math.sin(fighter.aimAngle) * 12,
      tx: tipX,
      ty: tipY,
      radius: halfWidth,
      angle: fighter.aimAngle,
      remainingSec: 0.18,
      durationSec: 0.18,
      color: isThirdHit ? '#C7D2FE' : weapon.accentColor,
    });
  }

  // weapon_resonance 3rd-hit melee elemental shockwave (all 4 pure-melee weapons)
  if (isThirdHit && stats.resonanceBonusDamage > 0) {
    const shockRadius = 118;
    pushFx(world, {
      kind: 'slam',
      x: fighter.x,
      y: fighter.y,
      radius: shockRadius,
      remainingSec: 0.3,
      durationSec: 0.3,
      color: '#F472B6',
    });
    for (const enemy of world.fighters) {
      if (!enemy.alive || enemy.id === fighter.id) continue;
      if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= shockRadius + enemy.radius) {
        applyDamage(world, fighter, enemy, stats.resonanceBonusDamage, {
          source: 'passive',
          skipOnHit: true,
        });
      }
    }
  }
}

function triggerSkill1(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
): void {
  const weapon = getWeaponSpec(fighter.weaponId);
  const stats = computeDerivedStats(fighter);

  fighter.cooldowns.skill1 = weapon.skill1.cooldownSec * stats.skill1CooldownMult;
  fighter.weaponSwingTimer = 0.28;
  fighter.revealedUntil = Math.max(fighter.revealedUntil, world.elapsedSec + 1.2);

  if (fighter.weaponId === 'frostblade') {
    fighter.spinTimer = weapon.skill1.durationSec ?? 0.8;
    executeFrostbladeSpinTick(world, fighter, false);
  } else if (fighter.weaponId === 'titan_shovel') {
    // Leap-slam forward
    const leapDist = Math.min(weapon.skill1.range, 145);
    const steps = 4;
    for (let s = 1; s <= steps; s++) {
      const nextPos = resolveCircleObstacles(
        fighter.x + (Math.cos(fighter.aimAngle) * leapDist) / steps,
        fighter.y + (Math.sin(fighter.aimAngle) * leapDist) / steps,
        fighter.radius,
      );
      fighter.x = nextPos.x;
      fighter.y = nextPos.y;
    }

    const radius = (weapon.skill1.radius ?? 130) * stats.skill1AreaMult;
    const damage = weapon.skill1.damage * stats.skill1DamageMult;
    const stunSec = weapon.skill1.stunDurationSec ?? 0.85;

    pushFx(world, {
      kind: 'slam',
      x: fighter.x,
      y: fighter.y,
      radius,
      remainingSec: 0.4,
      durationSec: 0.4,
      color: '#F59E0B',
    });

    for (const enemy of world.fighters) {
      if (!enemy.alive || enemy.id === fighter.id) continue;
      const dx = enemy.x - fighter.x;
      const dy = enemy.y - fighter.y;
      if (Math.hypot(dx, dy) <= radius + enemy.radius) {
        applyDamage(world, fighter, enemy, damage, {
          source: 'skill1',
          isSkill: true,
          stunDurationSec: stunSec,
        });
      }
    }
    for (const chest of world.chests) {
      if (!chest.active || chest.opened) continue;
      if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= radius + chest.radius) {
        damageChest(world, chest, damage);
      }
    }

    // Combo magma_quake: spawn 3 erupting fire fissures after 0.5s
    if (fighter.combos.includes('magma_quake')) {
      for (let i = -1; i <= 1; i++) {
        const fissureAngle = fighter.aimAngle + i * 0.65;
        const fx = fighter.x + Math.cos(fissureAngle) * 95;
        const fy = fighter.y + Math.sin(fissureAngle) * 95;
        const resolved = resolveCircleObstacles(fx, fy, 16);
        world.hazards.push({
          id: nextEntityId(world, 'haz'),
          ownerId: fighter.id,
          kind: 'magma_fissure',
          x: resolved.x,
          y: resolved.y,
          radius: 72 * stats.skill1AreaMult,
          remainingSec: 0.5,
          durationSec: 0.5,
          tickTimer: 0.5,
          dps: 0,
          burstDamage: Math.round(54 * stats.skill1DamageMult),
          isCombo: true,
        });
      }
    }
  } else if (fighter.weaponId === 'twin_claws') {
    // Loạn Vũ Móng Vuốt: crisp 28px forward step + rapid close-quarters flurry (4 hits +1/level)
    const stepDist = weapon.skill1.stepDistance ?? 28;
    const stepSubSteps = 2;
    for (let s = 0; s < stepSubSteps; s++) {
      const nextPos = resolveCircleObstacles(
        fighter.x + (Math.cos(fighter.aimAngle) * stepDist) / stepSubSteps,
        fighter.y + (Math.sin(fighter.aimAngle) * stepDist) / stepSubSteps,
        fighter.radius,
      );
      fighter.x = nextPos.x;
      fighter.y = nextPos.y;
    }

    const hasGlacialFlurry = fighter.combos.includes('glacial_flurry');
    const flurryHits = (weapon.skill1.hitCount ?? 4) + stats.skill1BoltBonus;
    const baseRadius = hasGlacialFlurry ? 122 : (weapon.skill1.radius ?? 104);
    const radius = baseRadius * stats.skill1AreaMult;
    const arcRad = weapon.skill1.arcRad ?? Math.PI * 1.05;
    const halfArc = arcRad * 0.5;
    const perHitDamage = weapon.skill1.damage * stats.skill1DamageMult;

    for (let h = 0; h < flurryHits; h++) {
      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === fighter.id) continue;
        const dx = enemy.x - fighter.x;
        const dy = enemy.y - fighter.y;
        const dist = Math.hypot(dx, dy);
        if (dist > radius + enemy.radius) continue;
        const angleTo = Math.atan2(dy, dx);
        if (dist > enemy.radius && Math.abs(normalizeAngleDiff(angleTo, fighter.aimAngle)) > halfArc) {
          continue;
        }
        applyDamage(world, fighter, enemy, perHitDamage, {
          source: 'skill1',
          isSkill: true,
          freezeDurationSec: hasGlacialFlurry ? 0.85 : undefined,
          skipOnHit: h > 0,
        });
      }
    }

    // Apply total flurry damage once per chest in the front arc
    for (const chest of world.chests) {
      if (!chest.active || chest.opened) continue;
      const dx = chest.x - fighter.x;
      const dy = chest.y - fighter.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + chest.radius) continue;
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(normalizeAngleDiff(angleTo, fighter.aimAngle)) <= halfArc + 0.25) {
        damageChest(world, chest, perHitDamage * flurryHits);
      }
    }

    // Multi-slash flurry VFX (+ icy frost-rend ripple when glacial_flurry is active)
    const slashOffsets = [-0.32, 0.32, -0.1, 0.1];
    for (let i = 0; i < slashOffsets.length; i++) {
      pushFx(world, {
        kind: 'slash',
        x: fighter.x,
        y: fighter.y,
        radius: radius * (0.86 + (i % 2) * 0.14),
        angle: fighter.aimAngle + slashOffsets[i],
        remainingSec: 0.24 + i * 0.03,
        durationSec: 0.24 + i * 0.03,
        color: hasGlacialFlurry ? (i % 2 === 0 ? '#60A5FA' : '#F472B6') : '#F472B6',
      });
    }
    if (hasGlacialFlurry) {
      pushFx(world, {
        kind: 'spin_ring',
        x: fighter.x,
        y: fighter.y,
        radius,
        remainingSec: 0.34,
        durationSec: 0.34,
        color: '#60A5FA',
      });
    }
  } else {
    // frost_spear Liên Hoàn Thương Trận: 360° immediate thrust burst + close-quarters frost_zone centered on cast spot
    const hasThunderLance = fighter.combos.includes('thunder_lance');
    const radius = (weapon.skill1.radius ?? 132) * stats.skill1AreaMult;
    const burstDamage = weapon.skill1.damage * stats.skill1DamageMult;
    const slowRatio = weapon.skill1.slowRatio ?? 0.32;
    const slowDurationSec = weapon.skill1.slowDurationSec ?? 1.2;
    const duration = weapon.skill1.durationSec ?? 2.6;
    const tickDps = (weapon.skill1.tickDamage ?? 26) * stats.skill1DamageMult;

    pushFx(world, {
      kind: 'spin_ring',
      x: fighter.x,
      y: fighter.y,
      radius,
      remainingSec: 0.32,
      durationSec: 0.32,
      color: hasThunderLance ? '#38BDF8' : weapon.accentColor,
    });

    for (const enemy of world.fighters) {
      if (!enemy.alive || enemy.id === fighter.id) continue;
      if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= radius + enemy.radius) {
        applyDamage(world, fighter, enemy, burstDamage, {
          source: 'skill1',
          isSkill: true,
          slowRatio,
          slowDurationSec,
        });
      }
    }

    for (const chest of world.chests) {
      if (!chest.active || chest.opened) continue;
      if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= radius + chest.radius) {
        damageChest(world, chest, burstDamage);
      }
    }

    world.hazards.push({
      id: nextEntityId(world, 'haz'),
      ownerId: fighter.id,
      kind: 'frost_zone',
      x: fighter.x,
      y: fighter.y,
      radius,
      remainingSec: duration,
      durationSec: duration,
      tickTimer: 0.4,
      dps: tickDps,
      slowRatio,
      silencesDash: hasThunderLance,
      isCombo: hasThunderLance,
    });
  }
}

function triggerSkill2(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
): void {
  const weapon = getWeaponSpec(fighter.weaponId);
  const stats = computeDerivedStats(fighter);

  fighter.cooldowns.skill2 = weapon.skill2.cooldownSec * stats.skill2CooldownMult;
  fighter.weaponSwingTimer = 0.28;
  fighter.revealedUntil = Math.max(fighter.revealedUntil, world.elapsedSec + 1.2);

  if (fighter.weaponId === 'frostblade') {
    // Dash-slash 230px forward
    const dashDist =
      (weapon.skill2.dashDistance ?? 230) * stats.skill2ControlRangeMult;
    const damage = weapon.skill2.damage * stats.skill2DamageMult;
    const hitIds = new Set<string>();
    let hitEnemy = false;
    const startX = fighter.x;
    const startY = fighter.y;

    const steps = 8;
    const stepX = (Math.cos(fighter.aimAngle) * dashDist) / steps;
    const stepY = (Math.sin(fighter.aimAngle) * dashDist) / steps;

    for (let s = 0; s < steps; s++) {
      const nextPos = resolveCircleObstacles(
        fighter.x + stepX,
        fighter.y + stepY,
        fighter.radius,
      );
      fighter.x = nextPos.x;
      fighter.y = nextPos.y;

      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === fighter.id || hitIds.has(enemy.id)) {
          continue;
        }
        if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= 46 + enemy.radius) {
          hitIds.add(enemy.id);
          hitEnemy = true;
          applyDamage(world, fighter, enemy, damage, {
            source: 'skill2',
            isSkill: true,
            slowRatio: weapon.skill2.slowRatio ?? 0.2,
            slowDurationSec: weapon.skill2.slowDurationSec ?? 1.2,
          });
        }
      }
      for (const chest of world.chests) {
        const chestKey = `chest:${chest.id}`;
        if (!chest.active || chest.opened || hitIds.has(chestKey)) continue;
        if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= 46 + chest.radius) {
          hitIds.add(chestKey);
          damageChest(world, chest, damage);
        }
      }
    }

    pushFx(world, {
      kind: 'dash_ghost',
      x: startX,
      y: startY,
      tx: fighter.x,
      ty: fighter.y,
      radius: 30,
      angle: fighter.aimAngle,
      remainingSec: 0.3,
      durationSec: 0.3,
      color: '#38BDF8',
    });

    if (hitEnemy) {
      triggerMistAssassinRefund(world, fighter);
    }
  } else if (fighter.weaponId === 'titan_shovel') {
    // Cone scoop with heavy knockback
    const range = (weapon.skill2.radius ?? 135) * stats.skill2ControlRangeMult;
    const damage = weapon.skill2.damage * stats.skill2DamageMult;
    const knockback = (weapon.skill2.knockback ?? 280) * stats.skill2ControlRangeMult;
    const hits = performMeleeArcHit(world, fighter, range, Math.PI * 0.85, damage, {
      source: 'skill2',
      isSkill: true,
      knockback,
    });
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: range,
      angle: fighter.aimAngle,
      remainingSec: 0.28,
      durationSec: 0.28,
      color: '#FBBF24',
    });
    if (hits > 0) {
      triggerMistAssassinRefund(world, fighter);
    }
  } else if (fighter.weaponId === 'twin_claws') {
    // Vồ Mồi Bóng Đêm: 210px sub-stepped collision-safe pounce + r=92px twin-rend (+25% crit vs slowed/frozen/<50% HP)
    const pounceDist =
      (weapon.skill2.dashDistance ?? 210) * stats.skill2ControlRangeMult;
    const strikeRadius =
      (weapon.skill2.radius ?? 92) * stats.skill2ControlRangeMult;
    const baseDamage = weapon.skill2.damage * stats.skill2DamageMult;
    const critBonus = weapon.skill2.critBonusRatio ?? 0.25;
    const startX = fighter.x;
    const startY = fighter.y;

    const steps = 8;
    const stepX = (Math.cos(fighter.aimAngle) * pounceDist) / steps;
    const stepY = (Math.sin(fighter.aimAngle) * pounceDist) / steps;
    for (let s = 0; s < steps; s++) {
      const nextPos = resolveCircleObstacles(
        fighter.x + stepX,
        fighter.y + stepY,
        fighter.radius,
      );
      fighter.x = nextPos.x;
      fighter.y = nextPos.y;
    }

    let hitEnemy = false;
    for (const enemy of world.fighters) {
      if (!enemy.alive || enemy.id === fighter.id) continue;
      if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= strikeRadius + enemy.radius) {
        const isVulnerable =
          world.elapsedSec < enemy.slowUntil ||
          world.elapsedSec < enemy.frozenUntil ||
          enemy.hp < enemy.maxHp * 0.5;
        const finalDmg = isVulnerable ? baseDamage * (1 + critBonus) : baseDamage;
        const dealt = applyDamage(world, fighter, enemy, finalDmg, {
          source: 'skill2',
          isSkill: true,
        });
        if (dealt > 0) {
          hitEnemy = true;
          if (isVulnerable) {
            pushFx(world, {
              kind: 'hit_spark',
              x: enemy.x,
              y: enemy.y,
              radius: 36,
              remainingSec: 0.28,
              durationSec: 0.28,
              color: '#F472B6',
            });
          }
        }
      }
    }

    const hitChests = new Set<string>();
    for (const chest of world.chests) {
      if (!chest.active || chest.opened || hitChests.has(chest.id)) continue;
      if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= strikeRadius + chest.radius) {
        hitChests.add(chest.id);
        damageChest(world, chest, baseDamage);
      }
    }

    pushFx(world, {
      kind: 'dash_ghost',
      x: startX,
      y: startY,
      tx: fighter.x,
      ty: fighter.y,
      radius: 26,
      angle: fighter.aimAngle,
      remainingSec: 0.28,
      durationSec: 0.28,
      color: '#F472B6',
    });
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: strikeRadius,
      angle: fighter.aimAngle - 0.35,
      remainingSec: 0.24,
      durationSec: 0.24,
      color: '#F472B6',
    });
    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius: strikeRadius,
      angle: fighter.aimAngle + 0.35,
      remainingSec: 0.24,
      durationSec: 0.24,
      color: '#FBCFE8',
    });

    if (hitEnemy) {
      triggerMistAssassinRefund(world, fighter);
    }
  } else {
    // frost_spear Quét Cán Thương 270°: wide 270° sweeping spear-hook that pulls hit enemies inward
    const radius = (weapon.skill2.radius ?? 138) * stats.skill2ControlRangeMult;
    const arcRad = weapon.skill2.arcRad ?? Math.PI * 1.5;
    const halfArc = arcRad * 0.5;
    const damage = weapon.skill2.damage * stats.skill2DamageMult;
    const pullDist = (weapon.skill2.pullStrength ?? 78) * stats.skill2ControlRangeMult;
    let hitEnemy = false;

    for (const enemy of world.fighters) {
      if (!enemy.alive || enemy.id === fighter.id) continue;
      const dx = enemy.x - fighter.x;
      const dy = enemy.y - fighter.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + enemy.radius) continue;
      const angleTo = Math.atan2(dy, dx);
      if (dist > enemy.radius && Math.abs(normalizeAngleDiff(angleTo, fighter.aimAngle)) > halfArc) {
        continue;
      }

      const dealt = applyDamage(world, fighter, enemy, damage, {
        source: 'skill2',
        isSkill: true,
      });
      if (dealt > 0) {
        hitEnemy = true;
        // Pull enemy inward toward wielder in collision-safe substeps
        const minStopDist = fighter.radius + enemy.radius + 10;
        if (enemy.alive && dist > minStopDist) {
          const actualPull = Math.min(pullDist, dist - minStopDist);
          const pullSubSteps = 3;
          const px = (-dx / dist) * (actualPull / pullSubSteps);
          const py = (-dy / dist) * (actualPull / pullSubSteps);
          for (let s = 0; s < pullSubSteps; s++) {
            const resolved = resolveCircleObstacles(
              enemy.x + px,
              enemy.y + py,
              enemy.radius,
            );
            enemy.x = resolved.x;
            enemy.y = resolved.y;
          }
        }
      }
    }

    for (const chest of world.chests) {
      if (!chest.active || chest.opened) continue;
      const dx = chest.x - fighter.x;
      const dy = chest.y - fighter.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius + chest.radius) continue;
      const angleTo = Math.atan2(dy, dx);
      if (Math.abs(normalizeAngleDiff(angleTo, fighter.aimAngle)) <= halfArc + 0.25) {
        damageChest(world, chest, damage);
      }
    }

    pushFx(world, {
      kind: 'slash',
      x: fighter.x,
      y: fighter.y,
      radius,
      angle: fighter.aimAngle,
      remainingSec: 0.28,
      durationSec: 0.28,
      color: '#818CF8',
    });
    pushFx(world, {
      kind: 'spin_ring',
      x: fighter.x,
      y: fighter.y,
      radius: radius * 0.88,
      remainingSec: 0.26,
      durationSec: 0.26,
      color: '#C7D2FE',
    });

    if (hitEnemy) {
      triggerMistAssassinRefund(world, fighter);
    }
  }
}

function triggerOverdrive(
  world: RoyaleWorldState,
  fighter: RoyaleFighterEntity,
): void {
  if (
    fighter.overdriveEnergy < 100 ||
    fighter.combos.length === 0 ||
    fighter.cooldowns.overdrive > 0
  ) {
    return;
  }

  fighter.overdriveEnergy = 0;
  fighter.cooldowns.overdrive = 1.0;
  fighter.revealedUntil = Math.max(fighter.revealedUntil, world.elapsedSec + 1.5);

  const primaryCombo =
    fighter.combos.find((id) => WEAPON_COMBO_IDS.has(id)) ?? fighter.combos[0];
  const comboSpec = ROYALE_COMBOS[primaryCombo];
  const stats = computeDerivedStats(fighter);

  pushFx(world, {
    kind: 'combo_unlock',
    x: fighter.x,
    y: fighter.y,
    radius: 110,
    remainingSec: 0.7,
    durationSec: 0.7,
    color: comboSpec.accentColor,
    text: comboSpec.overdriveName,
  });

  switch (primaryCombo) {
    case 'stormblade': {
      fighter.cooldowns.overdrive = 1.6;
      fighter.spinTimer = 1.6;
      executeFrostbladeSpinTick(world, fighter, true);
      break;
    }
    case 'magma_quake': {
      const novaRadius = 168;
      const novaDmg = Math.round(88 * stats.skill1DamageMult);
      pushFx(world, {
        kind: 'explosion',
        x: fighter.x,
        y: fighter.y,
        radius: novaRadius,
        remainingSec: 0.55,
        durationSec: 0.55,
        color: '#F97316',
      });
      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === fighter.id) continue;
        if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= novaRadius + enemy.radius) {
          applyDamage(world, fighter, enemy, novaDmg, {
            source: 'overdrive',
            isSkill: true,
            stunDurationSec: 0.8,
          });
        }
      }
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI * 2) / 6;
        const resolved = resolveCircleObstacles(
          fighter.x + Math.cos(angle) * 125,
          fighter.y + Math.sin(angle) * 125,
          16,
        );
        world.hazards.push({
          id: nextEntityId(world, 'haz'),
          ownerId: fighter.id,
          kind: 'magma_fissure',
          x: resolved.x,
          y: resolved.y,
          radius: 75,
          remainingSec: 0.55,
          durationSec: 0.55,
          tickTimer: 0.55,
          dps: 0,
          burstDamage: Math.round(62 * stats.skill1DamageMult),
          isCombo: true,
        });
      }
      break;
    }
    case 'glacial_flurry': {
      // Bão Móng Băng Tuyết: rapid spinning cryo-pounce burst around wielder (r=165px, 140+ dmg + 1.1s freeze)
      const pounceStep = 56;
      for (let s = 0; s < 3; s++) {
        const nextPos = resolveCircleObstacles(
          fighter.x + (Math.cos(fighter.aimAngle) * pounceStep) / 3,
          fighter.y + (Math.sin(fighter.aimAngle) * pounceStep) / 3,
          fighter.radius,
        );
        fighter.x = nextPos.x;
        fighter.y = nextPos.y;
      }

      const burstRadius = 165;
      const burstDmg = Math.round(140 * stats.skill1DamageMult);

      pushFx(world, {
        kind: 'spin_ring',
        x: fighter.x,
        y: fighter.y,
        radius: burstRadius,
        remainingSec: 0.48,
        durationSec: 0.48,
        color: '#60A5FA',
      });
      pushFx(world, {
        kind: 'spin_ring',
        x: fighter.x,
        y: fighter.y,
        radius: burstRadius * 0.72,
        remainingSec: 0.42,
        durationSec: 0.42,
        color: '#F472B6',
      });
      for (let i = 0; i < 3; i++) {
        pushFx(world, {
          kind: 'slash',
          x: fighter.x,
          y: fighter.y,
          radius: burstRadius,
          angle: fighter.aimAngle + (i * Math.PI * 2) / 3,
          remainingSec: 0.34,
          durationSec: 0.34,
          color: i % 2 === 0 ? '#93C5FD' : '#F472B6',
        });
      }

      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === fighter.id) continue;
        if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= burstRadius + enemy.radius) {
          applyDamage(world, fighter, enemy, burstDmg, {
            source: 'overdrive',
            isSkill: true,
            freezeDurationSec: 1.1,
          });
        }
      }
      for (const chest of world.chests) {
        if (!chest.active || chest.opened) continue;
        if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= burstRadius + chest.radius) {
          damageChest(world, chest, burstDmg);
        }
      }
      break;
    }
    case 'thunder_lance': {
      // Lôi Thương Thần Phạt: massive electrified spear shockwave (r=190px, 125+ dmg) + Giant storm_vortex centered on wielder
      const shockRadius = 190;
      const shockDmg = Math.round(125 * stats.skill1DamageMult);

      pushFx(world, {
        kind: 'explosion',
        x: fighter.x,
        y: fighter.y,
        radius: shockRadius,
        remainingSec: 0.5,
        durationSec: 0.5,
        color: '#818CF8',
      });
      pushFx(world, {
        kind: 'spin_ring',
        x: fighter.x,
        y: fighter.y,
        radius: shockRadius,
        remainingSec: 0.48,
        durationSec: 0.48,
        color: '#38BDF8',
      });

      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === fighter.id) continue;
        if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) <= shockRadius + enemy.radius) {
          pushFx(world, {
            kind: 'lightning_arc',
            x: fighter.x,
            y: fighter.y,
            tx: enemy.x,
            ty: enemy.y,
            radius: 20,
            remainingSec: 0.3,
            durationSec: 0.3,
            color: '#818CF8',
          });
          applyDamage(world, fighter, enemy, shockDmg, {
            source: 'overdrive',
            isSkill: true,
            slowRatio: 0.42,
            slowDurationSec: 1.5,
          });
        }
      }
      for (const chest of world.chests) {
        if (!chest.active || chest.opened) continue;
        if (Math.hypot(chest.x - fighter.x, chest.y - fighter.y) <= shockRadius + chest.radius) {
          damageChest(world, chest, shockDmg);
        }
      }

      world.hazards.push({
        id: nextEntityId(world, 'haz'),
        ownerId: fighter.id,
        kind: 'storm_vortex',
        x: fighter.x,
        y: fighter.y,
        radius: shockRadius,
        remainingSec: 4.0,
        durationSec: 4.0,
        tickTimer: 0.4,
        dps: Math.round(36 * stats.skill1DamageMult),
        slowRatio: 0.45,
        silencesDash: true,
        isCombo: true,
      });
      break;
    }
    case 'phantom_bomb': {
      const startX = fighter.x;
      const startY = fighter.y;
      const dest = resolveCircleObstacles(
        fighter.x + Math.cos(fighter.aimAngle) * 210,
        fighter.y + Math.sin(fighter.aimAngle) * 210,
        fighter.radius,
      );
      fighter.x = dest.x;
      fighter.y = dest.y;
      fighter.invulnUntil = Math.max(fighter.invulnUntil, world.elapsedSec + 0.35);

      for (let i = 0; i < 3; i++) {
        const angle = fighter.aimAngle + (i - 1) * 1.1;
        const dx = startX + Math.cos(angle) * 48;
        const dy = startY + Math.sin(angle) * 48;
        const pos = resolveCircleObstacles(dx, dy, 18);
        world.decoys.push({
          id: nextEntityId(world, 'decoy'),
          ownerId: fighter.id,
          animal: fighter.animal,
          x: pos.x,
          y: pos.y,
          radius: 18,
          remainingSec: 0.65,
          damage: 85,
          stunSec: 0.85,
          detonationRadius: 120,
        });
      }
      break;
    }
    case 'immortal_fury': {
      const megaShield = Math.round(fighter.maxHp * 0.55);
      fighter.maxShield = Math.max(fighter.maxShield, megaShield);
      fighter.shield = megaShield;
      fighter.vampRageUntil = Math.max(fighter.vampRageUntil, world.elapsedSec + 3.5);
      fighter.speedBoostUntil = Math.max(fighter.speedBoostUntil, world.elapsedSec + 3.5);
      fighter.speedBoostRatio = Math.max(fighter.speedBoostRatio, 0.25);

      pushFx(world, {
        kind: 'shield_break',
        x: fighter.x,
        y: fighter.y,
        radius: 155,
        remainingSec: 0.5,
        durationSec: 0.5,
        color: '#FB7185',
      });
      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === fighter.id) continue;
        const dx = enemy.x - fighter.x;
        const dy = enemy.y - fighter.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= 155 + enemy.radius) {
          applyDamage(world, fighter, enemy, 52, {
            source: 'overdrive',
            isSkill: true,
            knockback: 240,
            knockbackAngle: Math.atan2(dy, dx),
          });
        }
      }
      break;
    }
    case 'mist_assassin': {
      fighter.cooldowns.skill1 = 0;
      fighter.cooldowns.skill2 = 0;
      fighter.cooldowns.dash = 0;
      fighter.speedBoostUntil = Math.max(fighter.speedBoostUntil, world.elapsedSec + 2.2);
      fighter.speedBoostRatio = Math.max(fighter.speedBoostRatio, 0.42);
      performMeleeArcHit(world, fighter, 155, Math.PI, 92, {
        source: 'overdrive',
        isSkill: true,
      });
      pushFx(world, {
        kind: 'slash',
        x: fighter.x,
        y: fighter.y,
        radius: 155,
        angle: fighter.aimAngle,
        remainingSec: 0.35,
        durationSec: 0.35,
        color: '#2DD4BF',
      });
      break;
    }
    case 'king_slayer': {
      // Pure-melee Execution Lunge toward Most Wanted or highest-CP visible enemy within 360px
      let markTarget: RoyaleFighterEntity | null = null;
      const mw = getFighterById(world, world.mostWantedId);
      if (
        mw &&
        mw.alive &&
        mw.id !== fighter.id &&
        Math.hypot(mw.x - fighter.x, mw.y - fighter.y) <= 360
      ) {
        markTarget = mw;
      } else {
        let bestCp = -1;
        for (const enemy of world.fighters) {
          if (!enemy.alive || enemy.id === fighter.id) continue;
          if (!isFighterVisibleTo(world, enemy, fighter.id)) continue;
          if (Math.hypot(enemy.x - fighter.x, enemy.y - fighter.y) > 360) continue;
          if (enemy.cp > bestCp) {
            bestCp = enemy.cp;
            markTarget = enemy;
          }
        }
      }

      const startX = fighter.x;
      const startY = fighter.y;
      const lungeAngle = markTarget
        ? Math.atan2(markTarget.y - fighter.y, markTarget.x - fighter.x)
        : fighter.aimAngle;
      fighter.aimAngle = lungeAngle;
      const desiredDist = markTarget
        ? Math.min(
            240,
            Math.max(
              0,
              Math.hypot(markTarget.x - fighter.x, markTarget.y - fighter.y) -
                (fighter.radius + markTarget.radius + 8),
            ),
          )
        : 210;

      const steps = 8;
      const stepX = (Math.cos(lungeAngle) * desiredDist) / steps;
      const stepY = (Math.sin(lungeAngle) * desiredDist) / steps;
      for (let s = 0; s < steps; s++) {
        const nextPos = resolveCircleObstacles(
          fighter.x + stepX,
          fighter.y + stepY,
          fighter.radius,
        );
        fighter.x = nextPos.x;
        fighter.y = nextPos.y;
      }

      pushFx(world, {
        kind: 'dash_ghost',
        x: startX,
        y: startY,
        tx: fighter.x,
        ty: fighter.y,
        radius: 28,
        angle: lungeAngle,
        remainingSec: 0.32,
        durationSec: 0.32,
        color: '#FACC15',
      });
      pushFx(world, {
        kind: 'slash',
        x: fighter.x,
        y: fighter.y,
        radius: 112,
        angle: lungeAngle,
        remainingSec: 0.32,
        durationSec: 0.32,
        color: '#FACC15',
      });

      performMeleeArcHit(world, fighter, 112, Math.PI * 1.1, 110, {
        source: 'overdrive',
        isSkill: true,
        slowRatio: 0.45,
        slowDurationSec: 2.0,
      });
      break;
    }
  }
}

function updateXpOrbs(world: RoyaleWorldState, dt: number): void {
  for (let i = world.xpOrbs.length - 1; i >= 0; i--) {
    const orb = world.xpOrbs[i];

    // Apply scatter velocity & friction
    if (Math.abs(orb.vx) > 0.5 || Math.abs(orb.vy) > 0.5) {
      const resolved = resolveCircleObstacles(
        orb.x + orb.vx * dt,
        orb.y + orb.vy * dt,
        orb.radius,
      );
      orb.x = resolved.x;
      orb.y = resolved.y;
      const damping = Math.exp(-5.5 * dt);
      orb.vx *= damping;
      orb.vy *= damping;
    }

    // Find closest alive fighter within magnet/pickup range
    let collector: RoyaleFighterEntity | null = null;
    let closestDist = Infinity;

    for (const fighter of world.fighters) {
      if (!fighter.alive) continue;
      const stats = computeDerivedStats(fighter);
      const pickupRadius = BASE_XP_PICKUP_RADIUS * stats.pickupRadiusMult;
      const pullRadius = pickupRadius * 1.45;
      const dx = fighter.x - orb.x;
      const dy = fighter.y - orb.y;
      const dist = Math.hypot(dx, dy);

      if (dist <= pickupRadius && dist < closestDist) {
        closestDist = dist;
        collector = fighter;
      } else if (dist <= pullRadius && dist > 1e-3) {
        const pullSpeed = 280 * stats.pickupRadiusMult;
        orb.x += (dx / dist) * pullSpeed * dt;
        orb.y += (dy / dist) * pullSpeed * dt;
      }
    }

    if (collector) {
      grantXpToFighter(world, collector, orb.xp);
      if (orb.healRatio && orb.healRatio > 0) {
        collector.hp = Math.min(
          collector.maxHp,
          collector.hp + collector.maxHp * orb.healRatio,
        );
        pushFx(world, {
          kind: 'heal_ring',
          x: collector.x,
          y: collector.y,
          radius: 48,
          remainingSec: 0.35,
          durationSec: 0.35,
          color: '#4ADE80',
        });
      }
      world.xpOrbs.splice(i, 1);
    }
  }
}

function updateHazardsAndDecoys(world: RoyaleWorldState, dt: number): void {
  // Zone hazards
  for (let i = world.hazards.length - 1; i >= 0; i--) {
    const haz: RoyaleZoneHazard = world.hazards[i];
    const owner = getFighterById(world, haz.ownerId);
    haz.remainingSec -= dt;

    if (haz.kind === 'frost_zone' || haz.kind === 'storm_vortex') {
      const pullStrength = haz.kind === 'storm_vortex' ? 145 : 0;

      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === haz.ownerId) continue;
        const dx = haz.x - enemy.x;
        const dy = haz.y - enemy.y;
        const dist = Math.hypot(dx, dy);
        if (dist > haz.radius + enemy.radius) continue;

        if (haz.slowRatio) {
          applySlow(world, enemy, haz.slowRatio, 0.35);
        }
        if (haz.silencesDash) {
          enemy.silenceDashUntil = Math.max(
            enemy.silenceDashUntil,
            world.elapsedSec + 0.35,
          );
        }
        if (pullStrength > 0 && dist > 10) {
          const resolved = resolveCircleObstacles(
            enemy.x + (dx / dist) * pullStrength * dt,
            enemy.y + (dy / dist) * pullStrength * dt,
            enemy.radius,
          );
          enemy.x = resolved.x;
          enemy.y = resolved.y;
        }
      }

      haz.tickTimer -= dt;
      if (haz.tickTimer <= 0) {
        haz.tickTimer += 0.4;
        const tickDmg = Math.max(1, Math.round(haz.dps * 0.4));
        const zapBonus = haz.isCombo ? 22 : 0;

        for (const enemy of world.fighters) {
          if (!enemy.alive || enemy.id === haz.ownerId) continue;
          if (Math.hypot(enemy.x - haz.x, enemy.y - haz.y) <= haz.radius + enemy.radius) {
            applyDamage(world, owner, enemy, tickDmg + zapBonus, {
              source: haz.kind === 'storm_vortex' ? 'overdrive' : 'skill1',
              isSkill: true,
              skipOnHit: true,
            });
            if (haz.isCombo) {
              pushFx(world, {
                kind: 'lightning_arc',
                x: haz.x,
                y: haz.y,
                tx: enemy.x,
                ty: enemy.y,
                radius: 16,
                remainingSec: 0.2,
                durationSec: 0.2,
                color: '#818CF8',
              });
            }
          }
        }
      }
    }

    if (haz.remainingSec <= 0) {
      if (haz.kind === 'magma_fissure' && haz.burstDamage) {
        pushFx(world, {
          kind: 'explosion',
          x: haz.x,
          y: haz.y,
          radius: haz.radius,
          remainingSec: 0.4,
          durationSec: 0.4,
          color: '#F97316',
        });
        for (const enemy of world.fighters) {
          if (!enemy.alive || enemy.id === haz.ownerId) continue;
          if (Math.hypot(enemy.x - haz.x, enemy.y - haz.y) <= haz.radius + enemy.radius) {
            applyDamage(world, owner, enemy, haz.burstDamage, {
              source: 'combo',
              isSkill: true,
            });
          }
        }
      }
      world.hazards.splice(i, 1);
    }
  }

  // Phantom Bomb decoys
  for (let i = world.decoys.length - 1; i >= 0; i--) {
    const decoy = world.decoys[i];
    decoy.remainingSec -= dt;
    if (decoy.remainingSec <= 0) {
      const owner = getFighterById(world, decoy.ownerId);
      pushFx(world, {
        kind: 'explosion',
        x: decoy.x,
        y: decoy.y,
        radius: decoy.detonationRadius,
        remainingSec: 0.45,
        durationSec: 0.45,
        color: '#E879F9',
      });
      for (const enemy of world.fighters) {
        if (!enemy.alive || enemy.id === decoy.ownerId) continue;
        if (
          Math.hypot(enemy.x - decoy.x, enemy.y - decoy.y) <=
          decoy.detonationRadius + enemy.radius
        ) {
          applyDamage(world, owner, enemy, decoy.damage, {
            source: 'combo',
            isSkill: true,
            stunDurationSec: decoy.stunSec,
          });
        }
      }
      world.decoys.splice(i, 1);
    }
  }
}

function updatePeriodicWorldSpawns(
  world: RoyaleWorldState,
  prevElapsedSec: number,
): void {
  // Activate scheduled Supply Chests (including 60s & 150s Golden Chests in Core Arena)
  for (const chest of world.chests) {
    if (!chest.active && !chest.opened && world.elapsedSec >= chest.spawnAtSec) {
      chest.active = true;
      if (chest.tier === 'golden') {
        world.alertBanner = {
          text: '✨ RƯƠNG VÀNG XUẤT HIỆN TẠI ĐẤU TRƯỜNG LÕI!',
          tone: 'info',
          expiresAt: world.elapsedSec + 4.0,
        };
      }
    }
  }

  // Spawn periodic medium Supply Chests every 35s up to cap
  if (
    Math.floor(prevElapsedSec / 35) < Math.floor(world.elapsedSec / 35) &&
    world.chests.length < MAX_CHESTS &&
    world.storm.safeRadius > 260
  ) {
    const angle = nextRandom(world) * Math.PI * 2;
    const dist = world.storm.safeRadius * (0.28 + nextRandom(world) * 0.42);
    const pos = resolveCircleObstacles(
      world.storm.centerX + Math.cos(angle) * dist,
      world.storm.centerY + Math.sin(angle) * dist,
      26,
    );
    world.chests.push({
      id: nextEntityId(world, 'chest'),
      tier: 'medium',
      x: pos.x,
      y: pos.y,
      radius: 24,
      hp: 140,
      maxHp: 140,
      xpBurst: ROYALE_XP_ORB_VALUES.chest,
      healRatio: 0.3,
      opened: false,
      spawnAtSec: world.elapsedSec,
      active: true,
    });
  }

  // Periodic XP Orb respawns every 2.4s
  if (
    Math.floor(prevElapsedSec / 2.4) < Math.floor(world.elapsedSec / 2.4) &&
    world.xpOrbs.length < 64
  ) {
    const weightedZones: RoyaleZoneId[] = [
      'crystal_mine',
      'crystal_mine',
      'core_arena',
      'core_arena',
      'pine_woods',
      'ice_ruins',
      'slip_lake',
    ];
    for (let k = 0; k < 2; k++) {
      const zoneId =
        weightedZones[Math.floor(nextRandom(world) * weightedZones.length)];
      spawnZoneXpOrb(world, zoneId);
    }
  }
}

function updateStormAndShrine(world: RoyaleWorldState, dt: number): void {
  world.storm = getStormState(world.elapsedSec);

  // Storm damage outside safe radius
  if (world.storm.damagePerSec > 0) {
    for (const fighter of world.fighters) {
      if (!fighter.alive) continue;
      const dist = Math.hypot(
        fighter.x - world.storm.centerX,
        fighter.y - world.storm.centerY,
      );
      if (dist > world.storm.safeRadius) {
        applyDamage(world, null, fighter, world.storm.damagePerSec * dt, {
          source: 'storm',
          skipOnHit: true,
        });
      }
    }
  }

  // Healing Shrine in Frozen Slip Lake
  if (world.shrineCooldownLeftSec > 0) {
    world.shrineCooldownLeftSec = Math.max(0, world.shrineCooldownLeftSec - dt);
  } else {
    let shrineUsedToFull = false;
    for (const fighter of world.fighters) {
      if (!fighter.alive || fighter.hp >= fighter.maxHp) continue;
      const dist = Math.hypot(
        fighter.x - ROYALE_HEALING_SHRINE.x,
        fighter.y - ROYALE_HEALING_SHRINE.y,
      );
      if (dist <= ROYALE_HEALING_SHRINE.radius) {
        fighter.hp = Math.min(
          fighter.maxHp,
          fighter.hp + fighter.maxHp * ROYALE_HEALING_SHRINE.healPerSecRatio * dt,
        );
        if (fighter.hp >= fighter.maxHp) {
          shrineUsedToFull = true;
        }
      }
    }
    if (shrineUsedToFull) {
      world.shrineCooldownLeftSec = ROYALE_HEALING_SHRINE.cooldownSec;
      pushFx(world, {
        kind: 'heal_ring',
        x: ROYALE_HEALING_SHRINE.x,
        y: ROYALE_HEALING_SHRINE.y,
        radius: ROYALE_HEALING_SHRINE.radius,
        remainingSec: 0.6,
        durationSec: 0.6,
        color: '#22D3EE',
      });
    }
  }
}

function updateMostWanted(world: RoyaleWorldState): void {
  const evalResult = evaluateMostWanted(
    world.fighters,
    world.elapsedSec,
    world.mostWantedId,
  );

  if (evalResult.warningSecLeft !== null && !world.mostWantedWarned) {
    world.mostWantedWarned = true;
    world.alertBanner = {
      text: '⚠️ Sắp lộ diện Kẻ Mạnh Nhất sau 10s...',
      tone: 'warning',
      expiresAt: world.elapsedSec + 4.5,
    };
  }

  if (evalResult.changed) {
    world.mostWantedId = evalResult.mostWantedId;
    for (const fighter of world.fighters) {
      fighter.isMostWanted = fighter.id === world.mostWantedId;
    }

    if (evalResult.mostWantedId !== null) {
      const holder = getFighterById(world, evalResult.mostWantedId);
      if (holder) {
        if (!world.mostWantedRevealed) {
          world.mostWantedRevealed = true;
          world.alertBanner = {
            text: `👑 KẺ MẠNH NHẤT LỘ DIỆN: ${holder.name} (${holder.cp} CP)!`,
            tone: 'danger',
            expiresAt: world.elapsedSec + 5.0,
          };
        } else {
          world.alertBanner = {
            text: `👑 VƯƠNG MIỆN ĐỔI CHỦ: ${holder.name} (${holder.cp} CP)!`,
            tone: 'danger',
            expiresAt: world.elapsedSec + 4.0,
          };
        }
      }
    }
  }
}

function checkMatchOver(world: RoyaleWorldState): void {
  if (world.fighters.length < 2) return;
  const alive = world.fighters.filter((f) => f.alive);
  if (alive.length <= 1) {
    world.phase = 'matchOver';
    if (alive.length === 1) {
      alive[0].placement = 1;
      world.winnerId = alive[0].id;
    } else {
      world.winnerId = null;
    }
  }
}

/**
 * Advances the Weapon Royale world simulation by a single fixed step `dt` (clamped to 50ms).
 */
export function stepRoyaleWorld(
  world: RoyaleWorldState,
  inputsById: Record<string, RoyaleInput>,
  rawDt: number,
): void {
  if (world.phase === 'lobby' || world.phase === 'matchOver') return;

  if (!Number.isFinite(rawDt) || rawDt <= 0) return;
  const dt = clamp(rawDt, 0, MAX_DT_SEC);

  if (world.phase === 'countdown') {
    world.countdownSec = Math.max(0, world.countdownSec - dt);
    if (world.countdownSec <= 0) {
      world.phase = 'fighting';
    }
    return;
  }

  const prevElapsedSec = world.elapsedSec;
  world.tick += 1;
  world.elapsedSec += dt;

  // 1. Periodic map chests & XP orbs
  updatePeriodicWorldSpawns(world, prevElapsedSec);

  // 2. Existing XP orb magnet pull & collection
  updateXpOrbs(world, dt);

  // 3. Per-fighter updates: timers, status, movement, dash, combat
  for (const fighter of world.fighters) {
    if (!fighter.alive) continue;

    // Cooldowns & animation timers
    const wasOverdriveActive = fighter.cooldowns.overdrive > 0;
    fighter.cooldowns.basic = Math.max(0, fighter.cooldowns.basic - dt);
    fighter.cooldowns.skill1 = Math.max(0, fighter.cooldowns.skill1 - dt);
    fighter.cooldowns.skill2 = Math.max(0, fighter.cooldowns.skill2 - dt);
    fighter.cooldowns.dash = Math.max(0, fighter.cooldowns.dash - dt);
    fighter.cooldowns.overdrive = Math.max(0, fighter.cooldowns.overdrive - dt);
    fighter.weaponSwingTimer = Math.max(0, fighter.weaponSwingTimer - dt);
    fighter.hitFlashTimer = Math.max(0, fighter.hitFlashTimer - dt);

    // Frostblade active spin ticks (5 ticks over 0.8s, or 9 ticks over 1.6s Super Cyclone)
    if (fighter.spinTimer > 0) {
      const prevSpin = fighter.spinTimer;
      const isSuper = wasOverdriveActive && fighter.combos.includes('stormblade');
      fighter.spinTimer = Math.max(0, fighter.spinTimer - dt);

      // Stormblade continuous pull while spinning
      if (fighter.combos.includes('stormblade')) {
        const pullRange = 175;
        for (const enemy of world.fighters) {
          if (!enemy.alive || enemy.id === fighter.id) continue;
          const dx = fighter.x - enemy.x;
          const dy = fighter.y - enemy.y;
          const dist = Math.hypot(dx, dy);
          if (dist > 28 && dist <= pullRange) {
            const pull = 135 * dt;
            const resolved = resolveCircleObstacles(
              enemy.x + (dx / dist) * pull,
              enemy.y + (dy / dist) * pull,
              enemy.radius,
            );
            enemy.x = resolved.x;
            enemy.y = resolved.y;
          }
        }
      }

      if (Math.ceil(fighter.spinTimer / 0.2) < Math.ceil(prevSpin / 0.2)) {
        executeFrostbladeSpinTick(world, fighter, isSuper);
      }
    }

    // Burn DoT
    if (world.elapsedSec < fighter.burnUntil && fighter.burnDps > 0) {
      const burnOwner = getFighterById(world, fighter.burnOwnerId);
      applyDamage(world, burnOwner, fighter, fighter.burnDps * dt, {
        source: 'burn',
        skipOnHit: true,
      });
      if (!fighter.alive) continue;
    }

    // Frost stack expiry
    if (fighter.frostStacks > 0 && world.elapsedSec >= fighter.frostStackExpiresAt) {
      fighter.frostStacks = 0;
    }

    const stats = computeDerivedStats(fighter);

    // passive_aegis regenerating shield every 12s out of damage
    if (stats.aegisShieldRatio > 0) {
      const aegisCap = Math.round(fighter.maxHp * stats.aegisShieldRatio);
      fighter.maxShield = Math.max(aegisCap, fighter.shield);
      if (
        fighter.shield < aegisCap &&
        world.elapsedSec - fighter.lastDamagedAt >= stats.aegisRegenIntervalSec &&
        world.elapsedSec - fighter.lastAegisTickAt >= stats.aegisRegenIntervalSec
      ) {
        fighter.shield = aegisCap;
        fighter.lastAegisTickAt = world.elapsedSec;
      }
    }

    // Resolve input (AI bot or human)
    const input: RoyaleInput =
      fighter.isBot || fighter.botTakeover
        ? computeBotInput(world, fighter, dt)
        : (inputsById[fighter.id] ?? {
            moveX: 0,
            moveY: 0,
            aimAngle: fighter.aimAngle,
            basicAttack: false,
            skill1: false,
            skill2: false,
            dash: false,
            overdrive: false,
          });

    // Non-blocking skill pick from input
    if (input.pickSkillId && fighter.pendingOffers.length > 0) {
      applyPlayerSkillPick(world, fighter.id, input.pickSkillId);
    }

    const isHardCC =
      world.elapsedSec < fighter.frozenUntil ||
      world.elapsedSec < fighter.stunnedUntil;

    if (!isHardCC && Number.isFinite(input.aimAngle)) {
      fighter.aimAngle = input.aimAngle;
    }

    // Dash initiation
    if (
      !isHardCC &&
      input.dash &&
      fighter.cooldowns.dash <= 0 &&
      world.elapsedSec >= fighter.silenceDashUntil
    ) {
      const hasMove = Math.hypot(input.moveX, input.moveY) > 0.1;
      const dashAngle = hasMove
        ? Math.atan2(input.moveY, input.moveX)
        : fighter.aimAngle;
      const dist = ROYALE_DASH_DISTANCE * stats.dashDistanceMult;
      const speed = dist / ROYALE_DASH_DODGE_SEC;

      // Combo phantom_bomb: leave exploding decoy at pre-dash origin
      if (fighter.combos.includes('phantom_bomb')) {
        world.decoys.push({
          id: nextEntityId(world, 'decoy'),
          ownerId: fighter.id,
          animal: fighter.animal,
          x: fighter.x,
          y: fighter.y,
          radius: 18,
          remainingSec: 1.3,
          damage: 75,
          stunSec: 0.7,
          detonationRadius: 112,
        });
      }

      pushFx(world, {
        kind: 'dash_ghost',
        x: fighter.x,
        y: fighter.y,
        radius: fighter.radius,
        angle: dashAngle,
        remainingSec: 0.25,
        durationSec: 0.25,
        color: '#E2E8F0',
      });

      fighter.dashTimer = ROYALE_DASH_DODGE_SEC;
      fighter.dashVx = Math.cos(dashAngle) * speed;
      fighter.dashVy = Math.sin(dashAngle) * speed;
      fighter.invulnUntil = Math.max(
        fighter.invulnUntil,
        world.elapsedSec + ROYALE_DASH_DODGE_SEC,
      );
      fighter.cooldowns.dash = ROYALE_DASH_CD * stats.dashCooldownMult;
      if (stats.dashShimmerDurationSec > 0) {
        fighter.stealthShimmerUntil =
          world.elapsedSec + stats.dashShimmerDurationSec;
      }
    }

    // Movement integration
    if (fighter.dashTimer > 0) {
      fighter.dashTimer = Math.max(0, fighter.dashTimer - dt);
      fighter.vx = fighter.dashVx;
      fighter.vy = fighter.dashVy;
      const dashSubSteps = 3;
      const stepX = (fighter.vx * dt) / dashSubSteps;
      const stepY = (fighter.vy * dt) / dashSubSteps;
      for (let s = 0; s < dashSubSteps; s++) {
        const resolved = resolveCircleObstacles(
          fighter.x + stepX,
          fighter.y + stepY,
          fighter.radius,
        );
        fighter.x = resolved.x;
        fighter.y = resolved.y;
      }
    } else if (!isHardCC) {
      let mx = Number.isFinite(input.moveX) ? input.moveX : 0;
      let my = Number.isFinite(input.moveY) ? input.moveY : 0;
      const mag = Math.hypot(mx, my);
      if (mag > 1) {
        mx /= mag;
        my /= mag;
      }

      let moveSpeed = ROYALE_BASE_MOVE_SPEED;
      if (isPointOnIceLake(fighter.x, fighter.y)) {
        moveSpeed *= 1.18;
      }
      if (
        fighter.isMostWanted &&
        world.elapsedSec - fighter.lastDamagedAt >= 4
      ) {
        moveSpeed *= 1 + stats.mostWantedOutOfCombatSpeedBonus;
      }
      if (world.elapsedSec < fighter.speedBoostUntil) {
        moveSpeed *= 1 + fighter.speedBoostRatio;
      }
      if (world.elapsedSec < fighter.slowUntil) {
        moveSpeed *= Math.max(0.25, 1 - fighter.slowRatio);
      }
      if (fighter.spinTimer > 0) {
        moveSpeed *= 0.85;
      }

      fighter.vx = mx * moveSpeed;
      fighter.vy = my * moveSpeed;
      fighter.x += fighter.vx * dt;
      fighter.y += fighter.vy * dt;

      if (mag > 0.08) {
        fighter.walkPhase += dt * (moveSpeed / 32);
      }
    } else {
      fighter.vx = 0;
      fighter.vy = 0;
    }

    // Clamp to obstacles & world boundaries, track stealth bush
    const clamped = resolveCircleObstacles(fighter.x, fighter.y, fighter.radius);
    fighter.x = clamped.x;
    fighter.y = clamped.y;
    fighter.inBush = isPointInBush(fighter.x, fighter.y);

    // Combat triggers
    if (!isHardCC) {
      if (input.overdrive) {
        triggerOverdrive(world, fighter);
      }
      if (input.skill1 && fighter.cooldowns.skill1 <= 0) {
        triggerSkill1(world, fighter);
      }
      if (input.skill2 && fighter.cooldowns.skill2 <= 0) {
        triggerSkill2(world, fighter);
      }
      if (input.basicAttack && fighter.cooldowns.basic <= 0 && fighter.spinTimer <= 0) {
        triggerBasicAttack(world, fighter);
      }
    }
  }

  // 4. Update zone hazards & phantom decoys (pure melee arena: zero ranged projectiles)
  updateHazardsAndDecoys(world, dt);

  // 5. Decay visual FX
  for (let i = world.fx.length - 1; i >= 0; i--) {
    world.fx[i].remainingSec -= dt;
    if (world.fx[i].remainingSec <= 0) {
      world.fx.splice(i, 1);
    }
  }

  // 6. Blizzard Storm DPS & Healing Shrine
  updateStormAndShrine(world, dt);

  // 7. Level-up offer queues, bot auto-pick & 10s expiry auto-pick
  for (const fighter of world.fighters) {
    if (!fighter.alive) continue;
    openNextSkillOfferIfNeeded(world, fighter);

    if (fighter.pendingOffers.length > 0 && fighter.offerExpiresAt !== null) {
      if (
        (fighter.isBot || fighter.botTakeover) &&
        world.elapsedSec >= fighter.offerExpiresAt - (OFFER_TIMEOUT_SEC - BOT_PICK_DELAY_SEC)
      ) {
        const chosen = chooseBotSkillOffer(fighter, fighter.pendingOffers);
        if (chosen) {
          applyPlayerSkillPick(world, fighter.id, chosen);
        }
      } else if (world.elapsedSec >= fighter.offerExpiresAt) {
        applyPlayerSkillPick(
          world,
          fighter.id,
          fighter.pendingOffers[0].skillId,
        );
      }
    }
  }

  // 8. 01:30 Most Wanted evaluation & alert banner expiry
  updateMostWanted(world);
  if (world.alertBanner && world.elapsedSec >= world.alertBanner.expiresAt) {
    world.alertBanner = null;
  }

  // 9. Match completion check
  checkMatchOver(world);
}

/**
 * Builds the read-only HUD snapshot for `localId` from the current world state.
 */
export function buildHudSnapshot(
  world: RoyaleWorldState,
  localId: string,
): RoyaleHudSnapshot {
  let aliveCount = 0;
  for (const fighter of world.fighters) {
    if (fighter.alive) aliveCount += 1;
  }

  const mostWantedFighter = getFighterById(world, world.mostWantedId);
  const mostWantedPosition =
    mostWantedFighter && mostWantedFighter.alive
      ? { x: mostWantedFighter.x, y: mostWantedFighter.y }
      : null;

  const mostWantedWarningSecLeft =
    world.elapsedSec >= MOST_WANTED_WARN_SEC &&
    world.elapsedSec < MOST_WANTED_START_SEC
      ? Math.ceil(MOST_WANTED_START_SEC - world.elapsedSec)
      : null;

  const topCp: RoyaleHudLeaderboardEntry[] = [...world.fighters]
    .sort((a, b) => {
      if (a.alive !== b.alive) return a.alive ? -1 : 1;
      if (b.cp !== a.cp) return b.cp - a.cp;
      if (b.kills !== a.kills) return b.kills - a.kills;
      return b.totalXp - a.totalXp;
    })
    .slice(0, 3)
    .map((f) => ({
      id: f.id,
      name: f.name,
      animal: f.animal,
      weaponId: f.weaponId,
      cp: f.cp,
      kills: f.kills,
      level: f.level,
      isMostWanted: f.isMostWanted,
      alive: f.alive,
    }));

  const killFeed = world.killFeed
    .filter((entry) => world.elapsedSec - entry.timestampSec <= KILL_FEED_TTL_SEC)
    .slice(0, 3);

  const alertBanner =
    world.alertBanner && world.elapsedSec < world.alertBanner.expiresAt
      ? { text: world.alertBanner.text, tone: world.alertBanner.tone }
      : null;

  return {
    phase: world.phase,
    elapsedSec: world.elapsedSec,
    aliveCount,
    totalFighters: world.fighters.length,
    storm: world.storm,
    mostWantedId: world.mostWantedId,
    mostWantedPosition,
    mostWantedWarningSecLeft,
    alertBanner,
    topCp,
    killFeed,
    localFighter: getFighterById(world, localId),
  };
}

/**
 * Builds the final match ranking summary when the match concludes.
 */
export function buildMatchResult(world: RoyaleWorldState): RoyaleMatchResult {
  const sorted = [...world.fighters].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (a.placement !== null && b.placement !== null && a.placement !== b.placement) {
      return a.placement - b.placement;
    }
    if (a.eliminatedAt !== null && b.eliminatedAt !== null && a.eliminatedAt !== b.eliminatedAt) {
      return b.eliminatedAt - a.eliminatedAt;
    }
    if (b.cp !== a.cp) return b.cp - a.cp;
    return b.kills - a.kills;
  });

  const rankings: RoyaleFighterSummary[] = sorted.map((f, idx) => ({
    id: f.id,
    name: f.name,
    animal: f.animal,
    weaponId: f.weaponId,
    isBot: f.isBot,
    placement: f.placement ?? idx + 1,
    kills: f.kills,
    level: f.level,
    cp: f.cp,
    peakCp: f.peakCp,
    damageDealt: Math.round(f.damageDealt),
    combos: [...f.combos],
    alive: f.alive,
  }));

  return {
    winnerId: world.winnerId ?? rankings[0]?.id ?? null,
    durationSec: world.elapsedSec,
    rankings,
  };
}
