import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  MOST_WANTED_START_SEC,
  MOST_WANTED_TRANSFER_MARGIN,
  MOST_WANTED_WARN_SEC,
  computeCombatPower,
  evaluateMostWanted,
} from '../combatPower.ts';
import {
  ROYALE_BUSHES,
  ROYALE_CENTER,
  ROYALE_CHEST_SPAWNS,
  ROYALE_HEALING_SHRINE,
  ROYALE_OBSTACLES,
  ROYALE_WORLD_SIZE,
  ROYALE_ZONES,
  getSpawnPositions,
  getStormState,
  isPointInBush,
  isPointOnIceLake,
  resolveCircleObstacles,
  segmentHitsObstacle,
} from '../mapLayout.ts';
import type { RoyaleFighterEntity, RoyaleZoneId } from '../types.ts';

function makeFighter(
  overrides: Partial<RoyaleFighterEntity> & { id: string },
): RoyaleFighterEntity {
  return {
    name: overrides.id,
    animal: 'dog',
    weaponId: 'frostblade',
    isBot: true,
    x: ROYALE_CENTER,
    y: ROYALE_CENTER,
    vx: 0,
    vy: 0,
    radius: 20,
    aimAngle: 0,
    alive: true,
    eliminatedAt: null,
    placement: null,
    hp: 260,
    maxHp: 260,
    shield: 0,
    maxShield: 0,
    lastDamagedAt: 0,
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
    inBush: false,
    revealedUntil: 0,
    cooldowns: { basic: 0, skill1: 0, skill2: 0, dash: 0, overdrive: 0 },
    basicHitStep: 0,
    lastBasicAt: 0,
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
    lastAegisTickAt: 0,
    weaponSwingTimer: 0,
    spinTimer: 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    hitFlashTimer: 0,
    walkPhase: 0,
    ...overrides,
  };
}

describe('Combat Power & 01:30 Most Wanted system', () => {
  it('computes exact CP from level, skill levels, active combos, and kills', () => {
    const f1 = makeFighter({
      id: 'f1',
      level: 1,
      skills: {},
      combos: [],
      kills: 0,
    });
    assert.equal(computeCombatPower(f1), 120);

    const f2 = makeFighter({
      id: 'f2',
      level: 5,
      skills: {
        weapon_skill1_up: 2,
        passive_volt: 1,
        passive_magnet: 3,
      },
      combos: ['stormblade'],
      kills: 2,
    });
    // 5*120 + (2+1+3)*85 + 1*350 + 2*150 = 600 + 510 + 350 + 300 = 1760
    assert.equal(computeCombatPower(f2), 1760);
  });

  it('warns at 80s, stays null until 89.9s, and locks highest-CP alive fighter at 90.0s', () => {
    assert.equal(MOST_WANTED_WARN_SEC, 80);
    assert.equal(MOST_WANTED_START_SEC, 90);
    assert.equal(MOST_WANTED_TRANSFER_MARGIN, 50);

    const a = makeFighter({ id: 'a', level: 3, kills: 1 }); // 360 + 150 = 510
    const b = makeFighter({ id: 'b', level: 4, kills: 2 }); // 480 + 300 = 780
    const c = makeFighter({ id: 'c', level: 9, kills: 5, alive: false }); // dead, ignored

    const early = evaluateMostWanted([a, b, c], 45, null);
    assert.deepEqual(early, {
      mostWantedId: null,
      warningSecLeft: null,
      changed: false,
    });

    const warn = evaluateMostWanted([a, b, c], 80, null);
    assert.deepEqual(warn, {
      mostWantedId: null,
      warningSecLeft: 10,
      changed: false,
    });

    const beforeReveal = evaluateMostWanted([a, b, c], 89.9, null);
    assert.equal(beforeReveal.mostWantedId, null);
    assert.equal(beforeReveal.warningSecLeft, 1);
    assert.equal(beforeReveal.changed, false);

    const reveal = evaluateMostWanted([a, b, c], 90.0, null);
    assert.deepEqual(reveal, {
      mostWantedId: 'b',
      warningSecLeft: null,
      changed: true,
    });
  });

  it('breaks Most Wanted ties deterministically by CP -> kills -> totalXp -> id', () => {
    // Same CP (480): x has 1 kill (3*120 + 150 = 510) vs y has 0 kills (4*120 = 480)?
    // Make exact same CP = 510: x (Lv3 + 1 kill = 510), y (Lv2 + 1 skill (85)? no: 360+150=510)
    // Better: Lv2 + 2 kills = 240 + 300 = 540; Lv4 + 0 kills + ... wait:
    // Use level + kills vs skills:
    // a: Lv3 (360) + 1 kill (150) = 510 CP
    // b: Lv3 (360) + 1 kill (150) = 510 CP, higher totalXp
    const a = makeFighter({ id: 'b_fighter', level: 3, kills: 1, totalXp: 250 });
    const b = makeFighter({ id: 'a_fighter', level: 3, kills: 1, totalXp: 400 });

    assert.equal(evaluateMostWanted([a, b], 95, null).mostWantedId, 'a_fighter');

    // Now test kills tiebreaker with equal CP:
    // killer: Lv2 (240) + 2 kills (300) + 1 skill? No: 240+300=540.
    // farmer: Lv4 (480) + 0 kills? 480 != 540.
    // Let killer have Lv1 (120) + 4 kills (600) = 720 CP
    // Let farmer have Lv6 (720) + 0 kills = 720 CP, higher totalXp
    const killer = makeFighter({ id: 'killer', level: 1, kills: 4, totalXp: 100 });
    const farmer = makeFighter({ id: 'farmer', level: 6, kills: 0, totalXp: 2000 });
    assert.equal(computeCombatPower(killer), 720);
    assert.equal(computeCombatPower(farmer), 720);
    assert.equal(evaluateMostWanted([farmer, killer], 90, null).mostWantedId, 'killer');

    // Complete tie on CP, kills, totalXp -> alphabetical id
    const t1 = makeFighter({ id: 'p2', level: 2, kills: 1, totalXp: 100 });
    const t2 = makeFighter({ id: 'p1', level: 2, kills: 1, totalXp: 100 });
    assert.equal(evaluateMostWanted([t1, t2], 90, null).mostWantedId, 'p1');
  });

  it('applies 50-CP hysteresis margin and transfers immediately on holder death', () => {
    // holder: Lv4 (480) + 1 skill (85) = 565 CP
    const holder = makeFighter({
      id: 'holder',
      level: 4,
      skills: { passive_volt: 1 },
    });
    // challenger: Lv5 (600) = 600 CP (+35 CP < 50 margin)
    const challengerSmallLead = makeFighter({
      id: 'challenger',
      level: 5,
    });

    const holdRes = evaluateMostWanted([holder, challengerSmallLead], 100, 'holder');
    assert.deepEqual(holdRes, {
      mostWantedId: 'holder',
      warningSecLeft: null,
      changed: false,
    });

    // challenger gains 1 kill (+150 -> 750 CP, lead = 185 >= 50)
    // Wait: test exact boundary of 49 vs 50 if possible, or >= 50!
    // Can we get exact +50?
    // holder: Lv5 (600) = 600
    // challenger: Lv2 (240) + 2 skills (170) + 1 kill (150) + ... wait:
    // 120*L + 85*S + 350*C + 150*K: gcd(120, 85, 350, 150) = 5! So +50 is exact!
    // holder = Lv5 (600)
    // challenger = Lv3 (360) + 2 skills (170) + Lv? Wait: 360 + 170 + 120 = 650! (Lv4 + 2 skills = 480 + 170 = 650!)
    const exactHolder = makeFighter({ id: 'h', level: 5 }); // 600 CP
    const exactChallenger = makeFighter({
      id: 'c',
      level: 4,
      skills: { passive_volt: 1, passive_frost: 1 },
    }); // 480 + 170 = 650 CP (exact +50)
    assert.equal(computeCombatPower(exactChallenger) - computeCombatPower(exactHolder), 50);

    const transferRes = evaluateMostWanted([exactHolder, exactChallenger], 110, 'h');
    assert.deepEqual(transferRes, {
      mostWantedId: 'c',
      warningSecLeft: null,
      changed: true,
    });

    // Dead holder transfers immediately even to lower CP survivor
    const deadHolder = makeFighter({ id: 'h', level: 10, alive: false });
    const survivor = makeFighter({ id: 's', level: 1 });
    const deathTransfer = evaluateMostWanted([deadHolder, survivor], 120, 'h');
    assert.deepEqual(deathTransfer, {
      mostWantedId: 's',
      warningSecLeft: null,
      changed: true,
    });
  });
});

describe('Map Layout (2800x2800) & Storm Schedule', () => {
  it('defines world constants, 5 tactical zones, obstacles, bushes, healing shrine, and chest spawns', () => {
    assert.equal(ROYALE_WORLD_SIZE, 2800);
    assert.equal(ROYALE_CENTER, 1400);

    const expectedZones: RoyaleZoneId[] = [
      'pine_woods',
      'ice_ruins',
      'slip_lake',
      'crystal_mine',
      'core_arena',
    ];
    assert.deepEqual(Object.keys(ROYALE_ZONES).sort(), [...expectedZones].sort());
    assert.equal(ROYALE_ZONES.core_arena.centerX, 1400);
    assert.equal(ROYALE_ZONES.core_arena.centerY, 1400);
    assert.equal(ROYALE_ZONES.core_arena.radius, 380);

    // Every zone has obstacles
    for (const zoneId of expectedZones) {
      const zoneObstacles = ROYALE_OBSTACLES.filter((o) => o.zoneId === zoneId);
      assert.ok(zoneObstacles.length >= 2, `Expected obstacles in ${zoneId}`);
    }

    // Core Arena center (r < 180) must be clear of obstacles
    for (const obs of ROYALE_OBSTACLES) {
      const cx = Math.max(obs.x, Math.min(ROYALE_CENTER, obs.x + obs.w));
      const cy = Math.max(obs.y, Math.min(ROYALE_CENTER, obs.y + obs.h));
      const dist = Math.hypot(ROYALE_CENTER - cx, ROYALE_CENTER - cy);
      assert.ok(dist >= 180, `Obstacle ${obs.id} too close to Core Arena center`);
    }

    // Bushes: >= 12 and concentrated in pine_woods
    assert.ok(ROYALE_BUSHES.length >= 12);
    const pineBushes = ROYALE_BUSHES.filter((b) => b.zoneId === 'pine_woods');
    assert.ok(pineBushes.length >= 6);
    assert.equal(isPointInBush(ROYALE_BUSHES[0].x, ROYALE_BUSHES[0].y), true);
    assert.equal(isPointInBush(ROYALE_CENTER, ROYALE_CENTER), false);

    // Healing Shrine in Frozen Slip Lake
    assert.equal(isPointOnIceLake(ROYALE_HEALING_SHRINE.x, ROYALE_HEALING_SHRINE.y), true);
    assert.equal(isPointOnIceLake(ROYALE_CENTER, ROYALE_CENTER), false);
    assert.equal(ROYALE_HEALING_SHRINE.healPerSecRatio, 0.12);
    assert.equal(ROYALE_HEALING_SHRINE.cooldownSec, 25);

    // Golden Chests in Core Arena at 60s and 150s
    const goldenChests = ROYALE_CHEST_SPAWNS.filter((c) => c.tier === 'golden');
    assert.ok(goldenChests.some((c) => c.spawnAtSec === 60 && c.zoneId === 'core_arena'));
    assert.ok(goldenChests.some((c) => c.spawnAtSec === 150 && c.zoneId === 'core_arena'));
  });

  it('follows the exact 5-phase Blizzard Storm schedule from 1360px to 0px', () => {
    const p1 = getStormState(0);
    assert.equal(p1.phase, 'early_farm');
    assert.equal(p1.safeRadius, 1360);
    assert.equal(p1.damagePerSec, 0);

    const p1End = getStormState(59.9);
    assert.equal(p1End.safeRadius, 1360);
    assert.equal(p1End.damagePerSec, 0);

    const p2Mid = getStormState(75);
    assert.equal(p2Mid.phase, 'first_shrink');
    assert.equal(p2Mid.damagePerSec, 8);
    assert.ok(Math.abs(p2Mid.safeRadius - 1140) < 0.01);

    const p3Start = getStormState(90);
    assert.equal(p3Start.phase, 'most_wanted');
    assert.equal(p3Start.damagePerSec, 14);
    assert.ok(Math.abs(p3Start.safeRadius - 920) < 0.01);

    const p4Start = getStormState(165);
    assert.equal(p4Start.phase, 'endgame');
    assert.equal(p4Start.damagePerSec, 22);
    assert.ok(Math.abs(p4Start.safeRadius - 560) < 0.01);

    const p5Start = getStormState(230);
    assert.equal(p5Start.phase, 'sudden_death');
    assert.equal(p5Start.damagePerSec, 35);
    assert.ok(Math.abs(p5Start.safeRadius - 260) < 0.01);

    const p5End = getStormState(285);
    assert.equal(p5End.phase, 'sudden_death');
    assert.equal(p5End.safeRadius, 0);
    assert.equal(p5End.damagePerSec, 35);

    const overtime = getStormState(350);
    assert.equal(overtime.safeRadius, 0);
  });

  it('spaces spawn positions evenly on r=1080 facing center without obstacle collisions', () => {
    for (const count of [8, 10, 12]) {
      const spawns = getSpawnPositions(count);
      assert.equal(spawns.length, count);

      for (let i = 0; i < count; i++) {
        const s = spawns[i];
        const distFromCenter = Math.hypot(s.x - ROYALE_CENTER, s.y - ROYALE_CENTER);
        assert.ok(Math.abs(distFromCenter - 1080) < 0.5);

        // Aim angle faces center
        const expectedAim = Math.atan2(ROYALE_CENTER - s.y, ROYALE_CENTER - s.x);
        assert.ok(Math.abs(s.aimAngle - expectedAim) < 1e-6);

        // Collision-free with all obstacles (fighter radius = 20)
        const resolved = resolveCircleObstacles(s.x, s.y, 20);
        assert.ok(
          Math.hypot(resolved.x - s.x, resolved.y - s.y) < 0.01,
          `Spawn ${i} (count=${count}) collided with obstacle`,
        );
      }
    }
  });

  it('resolves circle-obstacle collisions, clamps world bounds, and detects projectile wall hits', () => {
    // World boundary clamp
    const clamped = resolveCircleObstacles(-50, 2900, 20);
    assert.equal(clamped.x, 20);
    assert.equal(clamped.y, 2780);

    // Push out of a solid obstacle
    const wall = ROYALE_OBSTACLES.find((o) => o.blocksProjectiles)!;
    const midX = wall.x + wall.w / 2;
    const midY = wall.y + wall.h / 2;
    const pushed = resolveCircleObstacles(midX, wall.y + 4, 20);
    assert.ok(pushed.y <= wall.y - 20 + 0.01 || pushed.x <= wall.x - 20 + 0.01 || pushed.x >= wall.x + wall.w + 20 - 0.01);

    // Segment crossing obstacle returns true; segment in open Core Arena center returns false
    assert.equal(
      segmentHitsObstacle(wall.x - 30, midY, wall.x + wall.w + 30, midY),
      true,
    );
    assert.equal(
      segmentHitsObstacle(ROYALE_CENTER - 80, ROYALE_CENTER, ROYALE_CENTER + 80, ROYALE_CENTER),
      false,
    );
  });
});
