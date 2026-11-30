import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  applyPlayerSkillPick,
  buildHudSnapshot,
  buildMatchResult,
  createRoyaleWorld,
  isFighterVisibleTo,
  stepRoyaleWorld,
} from '../engine.ts';
import { chooseBotSkillOffer, computeBotInput } from '../botBrain.ts';
import {
  ROYALE_BASE_HP,
  ROYALE_LEVEL_HP_BONUS,
  getXpForNextLevel,
} from '../catalog.ts';
import {
  ROYALE_BUSHES,
  ROYALE_OBSTACLES,
  ROYALE_ZONES,
} from '../mapLayout.ts';
import { applySkillChoice } from '../skills.ts';
import type {
  RoyaleFighterConfig,
  RoyaleInput,
  RoyaleSkillOffer,
  RoyaleWeaponId,
  RoyaleWorldState,
} from '../types.ts';

const IDLE_INPUT: RoyaleInput = {
  moveX: 0,
  moveY: 0,
  aimAngle: 0,
  basicAttack: false,
  skill1: false,
  skill2: false,
  dash: false,
  overdrive: false,
};

function makeInput(overrides: Partial<RoyaleInput> = {}): RoyaleInput {
  return {
    ...IDLE_INPUT,
    ...overrides,
  };
}

function makeConfigs(
  weapons: readonly RoyaleWeaponId[] = ['frostblade', 'titan_shovel'],
): RoyaleFighterConfig[] {
  const animals = ['cat', 'dog', 'duck', 'panda', 'bunny', 'shark'] as const;
  return weapons.map((weaponId, idx) => ({
    id: `p${idx + 1}`,
    name: `Fighter ${idx + 1}`,
    animal: animals[idx % animals.length],
    weaponId,
    isBot: false,
  }));
}

function stepDuration(
  world: RoyaleWorldState,
  durationSec: number,
  getInputs?: (stepIdx: number) => Record<string, RoyaleInput>,
  dt = 1 / 60,
): void {
  const steps = Math.max(1, Math.round(durationSec / dt));
  for (let i = 0; i < steps; i++) {
    stepRoyaleWorld(world, getInputs ? getInputs(i) : {}, dt);
  }
}

describe('Weapon Royale 60Hz Simulation Engine & Tactical Bot Brain', () => {
  it('1. moves fighters, clamps against solid obstacles, and grants +18% speed on Frozen Slip Lake', () => {
    const world = createRoyaleWorld(makeConfigs(['frostblade', 'frostblade']), {
      seed: 101,
    });
    const [normalFighter, lakeFighter] = world.fighters;

    // Place normalFighter in open Core Arena (clear of pillars)
    normalFighter.x = 1400;
    normalFighter.y = 1400;
    // Place lakeFighter in Frozen Slip Lake center
    lakeFighter.x = ROYALE_ZONES.slip_lake.centerX;
    lakeFighter.y = ROYALE_ZONES.slip_lake.centerY;

    const startNormalX = normalFighter.x;
    const startLakeX = lakeFighter.x;

    stepDuration(world, 0.4, () => ({
      p1: makeInput({ moveX: 1, moveY: 0, aimAngle: 0 }),
      p2: makeInput({ moveX: 1, moveY: 0, aimAngle: 0 }),
    }));

    const normalDist = normalFighter.x - startNormalX;
    const lakeDist = lakeFighter.x - startLakeX;

    assert.ok(normalDist > 90 && normalDist < 110, `Expected ~100px normal move, got ${normalDist}`);
    const speedRatio = lakeDist / normalDist;
    assert.ok(
      Math.abs(speedRatio - 1.18) < 0.03,
      `Expected ~1.18x ice lake speed ratio, got ${speedRatio}`,
    );

    // Push normalFighter directly into a solid obstacle wall and verify clamping
    const wall = ROYALE_OBSTACLES[0];
    normalFighter.x = wall.x - normalFighter.radius - 5;
    normalFighter.y = wall.y + wall.h / 2;

    stepDuration(world, 0.5, () => ({
      p1: makeInput({ moveX: 1, moveY: 0, aimAngle: 0 }),
    }));

    assert.ok(
      normalFighter.x <= wall.x - normalFighter.radius + 0.5,
      `Fighter penetrated obstacle: x=${normalFighter.x}, wall.x=${wall.x}`,
    );
  });

  it('2. collects XP orbs, triggers non-blocking level-up with +24 HP/maxHp, and auto-picks after 10s', () => {
    const world = createRoyaleWorld(makeConfigs(['frostblade', 'titan_shovel']), {
      seed: 202,
    });
    const [p1] = world.fighters;
    p1.x = 1400;
    p1.y = 1400;
    p1.hp = 200;
    world.xpOrbs = [
      {
        id: 'test_orb_1',
        kind: 'crystal',
        x: 1410,
        y: 1400,
        vx: 0,
        vy: 0,
        xp: getXpForNextLevel(1) + 10,
        radius: 12,
        createdAt: 0,
      },
    ];

    stepDuration(world, 0.1);

    assert.equal(p1.level, 2);
    assert.equal(p1.maxHp, ROYALE_BASE_HP + ROYALE_LEVEL_HP_BONUS);
    assert.equal(p1.hp, 200 + ROYALE_LEVEL_HP_BONUS);
    assert.equal(p1.pendingOffers.length, 3);
    assert.ok(p1.offerExpiresAt !== null);

    // Non-blocking: fighter can still move while pendingOffers is open
    const beforeMoveX = p1.x;
    stepDuration(world, 0.25, () => ({
      p1: makeInput({ moveX: 1, moveY: 0 }),
    }));
    assert.ok(p1.x > beforeMoveX + 40, 'Fighter should keep moving while level-up bar is open');

    const firstOfferedSkillId = p1.pendingOffers[0].skillId;

    // Advance past 10s offer expiry -> auto-picks pendingOffers[0]
    stepDuration(world, 10.1);

    assert.equal(p1.pendingOffers.length, 0);
    assert.equal(p1.offerExpiresAt, null);
    assert.equal(p1.skills[firstOfferedSkillId], 1);
  });

  it('3. deals damage with Basic, Q, and E for all 4 pure-melee weapons without spawning projectiles', () => {
    const weapons: RoyaleWeaponId[] = [
      'frostblade',
      'titan_shovel',
      'twin_claws',
      'frost_spear',
    ];

    for (const weaponId of weapons) {
      for (const action of ['basicAttack', 'skill1', 'skill2'] as const) {
        const world = createRoyaleWorld(makeConfigs([weaponId, 'titan_shovel']), {
          seed: 303,
        });
        const [attacker, target] = world.fighters;
        attacker.x = 1350;
        attacker.y = 1400;
        // Put target within pure-melee reach along aimAngle = 0
        const dist =
          weaponId === 'twin_claws' && action === 'skill2'
            ? 190
            : weaponId === 'frost_spear'
              ? 100
              : 66;
        target.x = attacker.x + dist;
        target.y = attacker.y;
        target.hp = 500;
        target.maxHp = 500;
        world.xpOrbs = [];

        const hpBefore = target.hp;
        stepDuration(world, 1.0, (stepIdx) => ({
          p1: makeInput({
            aimAngle: 0,
            [action]: stepIdx === 0,
          }),
        }));

        assert.ok(
          target.hp < hpBefore,
          `Expected ${weaponId}.${action} to damage target (hpBefore=${hpBefore}, hpAfter=${target.hp})`,
        );
        assert.equal(
          world.projectiles.length,
          0,
          `Pure-melee ${weaponId}.${action} must spawn zero projectiles`,
        );
      }
    }
  });

  it('4. PvP kill drops 60% of victim totalXp as golden Soul Orbs (>= 90 XP) and heals killer +25% maxHp', () => {
    const world = createRoyaleWorld(
      makeConfigs(['titan_shovel', 'frostblade', 'frost_spear']),
      { seed: 404 },
    );
    const [killer, victim, bystander] = world.fighters;
    killer.x = 1360;
    killer.y = 1400;
    killer.hp = 120;
    killer.maxHp = 260;

    victim.x = 1415;
    victim.y = 1400;
    victim.hp = 20;
    victim.totalXp = 500; // 60% = 300 XP

    bystander.x = 2200;
    bystander.y = 2200;
    world.xpOrbs = [];

    // Strike victim once to eliminate; move killer away from soul orbs to inspect dropped total
    stepRoyaleWorld(
      world,
      { p1: makeInput({ aimAngle: 0, basicAttack: true }) },
      1 / 60,
    );

    assert.equal(victim.alive, false);
    assert.equal(killer.kills, 1);
    assert.equal(
      killer.hp,
      Math.min(killer.maxHp, 120 + killer.maxHp * 0.25),
      'Killer should immediately heal +25% maxHp on PvP elimination',
    );

    const soulOrbs = world.xpOrbs.filter((orb) => orb.kind === 'soul');
    assert.ok(
      soulOrbs.length >= 5 && soulOrbs.length <= 8,
      `Expected 5-8 soul orbs, got ${soulOrbs.length}`,
    );
    const totalDroppedXp = soulOrbs.reduce((sum, orb) => sum + orb.xp, 0);
    assert.equal(totalDroppedXp, 300);
    assert.equal(world.killFeed.length, 1);
    assert.equal(world.killFeed[0].killerId, killer.id);
    assert.equal(world.killFeed[0].victimId, victim.id);
  });

  it('5. killing Most Wanted (after 90s) drops 100% XP, heals +50% maxHp, and grants +1 immediate bonus draft', () => {
    const world = createRoyaleWorld(
      makeConfigs(['titan_shovel', 'frostblade', 'frost_spear']),
      { seed: 505 },
    );
    const [killer, king, bystander] = world.fighters;
    world.elapsedSec = 91;

    // Make king the highest CP fighter so evaluateMostWanted locks onto king
    king.level = 5;
    king.kills = 2;
    king.totalXp = 650;
    applySkillChoice(king, 'weapon_skill1_up');
    applySkillChoice(king, 'passive_volt');

    killer.x = 1360;
    killer.y = 1400;
    killer.hp = 100;
    killer.maxHp = 260;

    king.x = 1415;
    king.y = 1400;
    king.hp = 20;

    bystander.x = 1500;
    bystander.y = 1500;
    world.xpOrbs = [];

    // Tick once at 91s so Most Wanted locks onto king
    stepRoyaleWorld(world, {}, 1 / 60);
    assert.equal(world.mostWantedId, king.id);
    assert.equal(king.isMostWanted, true);

    // Eliminate king
    stepRoyaleWorld(
      world,
      { p1: makeInput({ aimAngle: 0, basicAttack: true }) },
      1 / 60,
    );

    assert.equal(king.alive, false);
    assert.equal(killer.hp, 100 + killer.maxHp * 0.5);

    const soulOrbs = world.xpOrbs.filter((orb) => orb.kind === 'soul');
    const totalDroppedXp = soulOrbs.reduce((sum, orb) => sum + orb.xp, 0);
    assert.equal(totalDroppedXp, 650, 'Most Wanted must drop 100% of totalXp');

    // Next tick opens the bonus draft if not already opened immediately
    stepRoyaleWorld(world, {}, 1 / 60);
    assert.ok(
      killer.pendingOffers.length > 0,
      'Killing Most Wanted must grant +1 immediate bonus level-up draft',
    );
    assert.equal(world.killFeed[0].wasMostWanted, true);
  });

  it('6. triggers Synergy Combos (stormblade Q lightning pull, phantom_bomb decoy on dash, R Overdrive at 100% energy)', () => {
    // 6a. stormblade Q pulls & strikes with lightning arcs + R Super Cyclone
    const worldA = createRoyaleWorld(
      makeConfigs(['frostblade', 'titan_shovel', 'frost_spear']),
      { seed: 601 },
    );
    const [blade, dummy, spare] = worldA.fighters;
    applySkillChoice(blade, 'weapon_skill1_up');
    applySkillChoice(blade, 'passive_volt');
    assert.ok(blade.combos.includes('stormblade'));

    blade.x = 1350;
    blade.y = 1400;
    dummy.x = 1495; // 145px away -> pulled inward & struck by stormblade lightning
    dummy.y = 1400;
    dummy.hp = 600;
    dummy.maxHp = 600;
    spare.x = 2000;
    spare.y = 2000;
    worldA.xpOrbs = [];

    const initialDist = Math.hypot(dummy.x - blade.x, dummy.y - blade.y);
    stepDuration(worldA, 0.4, (i) => ({
      p1: makeInput({ skill1: i === 0 }),
    }));
    const afterDist = Math.hypot(dummy.x - blade.x, dummy.y - blade.y);
    const hasLightningFx = worldA.fx.some((fx) => fx.kind === 'lightning_arc');

    assert.ok(afterDist < initialDist, 'stormblade Q should pull nearby enemies inward');
    assert.ok(hasLightningFx, 'stormblade Q should emit lightning_arc VFX');
    assert.ok(dummy.hp < 600, 'stormblade Q should damage nearby enemy');

    // Charge Overdrive to 100% and cast R
    blade.overdriveEnergy = 100;
    blade.cooldowns.overdrive = 0;
    dummy.x = 1460;
    dummy.y = 1400;
    const hpBeforeR = dummy.hp;
    stepRoyaleWorld(worldA, { p1: makeInput({ overdrive: true }) }, 1 / 60);
    assert.equal(blade.overdriveEnergy, 0, 'Casting R Overdrive should consume 100% energy');
    assert.ok(dummy.hp < hpBeforeR, 'stormblade R Overdrive should deal immediate damage');

    // 6b. phantom_bomb leaves exploding decoy on dash
    const worldB = createRoyaleWorld(
      makeConfigs(['twin_claws', 'titan_shovel']),
      { seed: 602 },
    );
    const [phantom, victim] = worldB.fighters;
    applySkillChoice(phantom, 'passive_phantom');
    applySkillChoice(phantom, 'passive_blaze');
    assert.ok(phantom.combos.includes('phantom_bomb'));

    phantom.x = 1400;
    phantom.y = 1400;
    victim.x = 1435;
    victim.y = 1400;
    victim.hp = 300;
    victim.maxHp = 300;
    worldB.xpOrbs = [];

    stepRoyaleWorld(
      worldB,
      { p1: makeInput({ moveX: -1, moveY: 0, dash: true }) },
      1 / 60,
    );
    assert.equal(worldB.decoys.length, 1, 'phantom_bomb dash should spawn a decoy');

    // Advance 1.4s so the 1.3s decoy detonates and damages + stuns victim
    stepDuration(worldB, 1.4);
    assert.equal(worldB.decoys.length, 0);
    assert.ok(victim.hp < 300, 'phantom_bomb decoy detonation should damage nearby enemy');
    assert.ok(victim.stunnedUntil > worldB.elapsedSec, 'phantom_bomb decoy should stun victim');
  });

  it('7. hides normal fighter in stealth bush from distant viewers & bots, but NEVER hides Most Wanted', () => {
    const world = createRoyaleWorld(
      [
        { id: 'hider', name: 'Bush Cat', animal: 'cat', weaponId: 'frostblade', isBot: false },
        { id: 'viewer', name: 'Scout Bot', animal: 'duck', weaponId: 'twin_claws', isBot: true, difficulty: 'hard' },
      ],
      { seed: 707 },
    );
    const [hider, viewer] = world.fighters;
    const bush = ROYALE_BUSHES[0];

    hider.x = bush.x;
    hider.y = bush.y;
    viewer.x = bush.x + 260;
    viewer.y = bush.y;
    world.xpOrbs = [];

    stepRoyaleWorld(world, {}, 1 / 60);

    assert.equal(hider.inBush, true);
    assert.equal(isFighterVisibleTo(world, hider, viewer.id), false);

    // Bot should NOT fire at invisible bush enemy
    const botInputHidden = computeBotInput(world, viewer, 1 / 60);
    assert.equal(botInputHidden.basicAttack, false);

    // Close proximity (<= 95px) reveals hider
    viewer.x = bush.x + 80;
    assert.equal(isFighterVisibleTo(world, hider, viewer.id), true);

    // Distant again, but mark Most Wanted -> ALWAYS visible!
    viewer.x = bush.x + 300;
    hider.isMostWanted = true;
    world.mostWantedId = hider.id;
    assert.equal(isFighterVisibleTo(world, hider, viewer.id), true);

    // Bot skill selection prefers combo-completing offers
    const offers: RoyaleSkillOffer[] = [
      { skillId: 'passive_magnet', currentLevel: 0, nextLevel: 1, completesComboId: null },
      { skillId: 'passive_frost', currentLevel: 0, nextLevel: 1, completesComboId: 'glacial_flurry' },
      { skillId: 'weapon_tempo', currentLevel: 0, nextLevel: 1, completesComboId: null },
    ];
    assert.equal(chooseBotSkillOffer(viewer, offers), 'passive_frost');
  });

  it('8. ticks storm damage outside safe radius and ends match (phase=matchOver) with winner when <= 1 alive', () => {
    const world = createRoyaleWorld(makeConfigs(['frostblade', 'frost_spear']), {
      seed: 808,
    });
    const [survivor, doomed] = world.fighters;

    // Advance clock into first_shrink (storm DPS = 8)
    world.elapsedSec = 70;
    survivor.x = 1400;
    survivor.y = 1400;
    doomed.x = 2750; // far outside safe radius
    doomed.y = 2750;
    doomed.hp = 10;

    stepDuration(world, 2.0);

    assert.equal(doomed.alive, false);
    assert.equal(doomed.placement, 2);
    assert.equal(survivor.alive, true);
    assert.equal(survivor.placement, 1);
    assert.equal(world.phase, 'matchOver');
    assert.equal(world.winnerId, survivor.id);

    const hud = buildHudSnapshot(world, survivor.id);
    assert.equal(hud.phase, 'matchOver');
    assert.equal(hud.aliveCount, 1);
    assert.equal(hud.localFighter?.id, survivor.id);

    const result = buildMatchResult(world);
    assert.equal(result.winnerId, survivor.id);
    assert.equal(result.rankings[0].id, survivor.id);
    assert.equal(result.rankings[0].placement, 1);
    assert.equal(result.rankings[1].id, doomed.id);
    assert.equal(result.rankings[1].placement, 2);

    // applyPlayerSkillPick sanity check on valid offer
    const worldPick = createRoyaleWorld(makeConfigs(['frostblade', 'frost_spear']), {
      seed: 809,
    });
    const f = worldPick.fighters[0];
    f.pendingOffers = [
      { skillId: 'weapon_skill1_up', currentLevel: 0, nextLevel: 1, completesComboId: null },
    ];
    f.offerExpiresAt = 10;
    assert.equal(applyPlayerSkillPick(worldPick, f.id, 'weapon_skill1_up'), true);
    assert.equal(f.skills.weapon_skill1_up, 1);
    assert.equal(applyPlayerSkillPick(worldPick, f.id, 'weapon_skill1_up'), false);
  });

  it('9. stormblade R stays in Super Cyclone for the full 1.6s (including near t=1.3s) without recharging overdriveEnergy', () => {
    const world = createRoyaleWorld(
      makeConfigs(['frostblade', 'titan_shovel']),
      { seed: 901 },
    );
    const [blade, dummy] = world.fighters;
    applySkillChoice(blade, 'weapon_skill1_up');
    applySkillChoice(blade, 'passive_volt');
    assert.ok(blade.combos.includes('stormblade'));

    blade.x = 1400;
    blade.y = 1400;
    blade.overdriveEnergy = 100;
    blade.cooldowns.overdrive = 0;

    dummy.x = 1475;
    dummy.y = 1400;
    dummy.hp = 2000;
    dummy.maxHp = 2000;
    world.xpOrbs = [];

    // Cast R Overdrive at t = 0
    stepRoyaleWorld(world, { p1: makeInput({ overdrive: true }) }, 1 / 60);
    assert.equal(blade.overdriveEnergy, 0);

    // Advance past 0.85s to t ~ 1.15s, keeping dummy inside spin radius
    stepDuration(world, 1.15, () => {
      dummy.x = 1475;
      dummy.y = 1400;
      return {};
    });
    assert.equal(blade.overdriveEnergy, 0);

    // Clear FX and step across t = 1.3s (1.15s -> 1.40s) to inspect the tick near t=1.3s
    world.fx = [];
    const hpBeforeLateTick = dummy.hp;
    stepDuration(world, 0.25, () => {
      dummy.x = 1475;
      dummy.y = 1400;
      return {};
    });

    const lateSuperRings = world.fx.filter(
      (fx) => fx.kind === 'spin_ring' && fx.color === '#FACC15',
    );
    const lateNormalRings = world.fx.filter(
      (fx) => fx.kind === 'spin_ring' && fx.color === '#38BDF8',
    );
    assert.ok(
      lateSuperRings.length >= 1,
      'Expected golden Super Cyclone spin_ring FX near t=1.3s',
    );
    assert.equal(
      lateNormalRings.length,
      0,
      'Super Cyclone should not revert to normal spin_ring mid-duration',
    );
    assert.ok(dummy.hp < hpBeforeLateTick, 'Super Cyclone should still damage enemies near t=1.3s');
    assert.equal(
      blade.overdriveEnergy,
      0,
      'overdriveEnergy must stay 0 during late Super Cyclone ticks',
    );

    // Finish remaining duration past 1.6s
    stepDuration(world, 0.3, () => {
      dummy.x = 1475;
      dummy.y = 1400;
      return {};
    });
    assert.equal(blade.spinTimer, 0);
    assert.equal(
      blade.overdriveEnergy,
      0,
      'overdriveEnergy must stay 0 throughout the full 1.6s Super Cyclone',
    );
  });

  it('10. Supply Chests take clean single-hit damage from frostblade E, twin_claws Q/E, and frost_spear Basic/Q/E', () => {
    // 10a. frostblade E dash-slash hits chest once (54 damage)
    const worldBlade = createRoyaleWorld(
      makeConfigs(['frostblade', 'titan_shovel']),
      { seed: 1001 },
    );
    const [blade, otherA] = worldBlade.fighters;
    blade.x = 1400;
    blade.y = 1400;
    otherA.x = 2400;
    otherA.y = 2400;
    worldBlade.xpOrbs = [];

    const chestA = worldBlade.chests[0];
    chestA.active = true;
    chestA.opened = false;
    chestA.tier = 'golden';
    chestA.hp = 240;
    chestA.maxHp = 240;
    chestA.x = 1490;
    chestA.y = 1400;

    stepRoyaleWorld(
      worldBlade,
      { p1: makeInput({ aimAngle: 0, skill2: true }) },
      1 / 60,
    );
    assert.equal(
      chestA.hp,
      240 - 54,
      `Expected frostblade E to hit chest once for 54 dmg, remaining hp=${chestA.hp}`,
    );

    // 10b. twin_claws E pounce lands on chest once (62 damage) and Q flurry hits chest cleanly (4 * 20 = 80)
    const worldClaws = createRoyaleWorld(
      makeConfigs(['twin_claws', 'titan_shovel']),
      { seed: 1002 },
    );
    const [claws, otherB] = worldClaws.fighters;
    claws.x = 1300;
    claws.y = 1400;
    otherB.x = 2400;
    otherB.y = 2400;
    worldClaws.xpOrbs = [];

    const chestB = worldClaws.chests[0];
    chestB.active = true;
    chestB.opened = false;
    chestB.tier = 'golden';
    chestB.hp = 240;
    chestB.maxHp = 240;
    chestB.x = 1500;
    chestB.y = 1400;

    stepRoyaleWorld(
      worldClaws,
      { p1: makeInput({ aimAngle: 0, skill2: true }) },
      1 / 60,
    );
    assert.equal(
      chestB.hp,
      240 - 62,
      `Expected twin_claws E to hit chest once for 62 dmg, remaining hp=${chestB.hp}`,
    );

    claws.x = 1420;
    claws.y = 1400;
    stepRoyaleWorld(
      worldClaws,
      { p1: makeInput({ aimAngle: 0, skill1: true }) },
      1 / 60,
    );
    assert.equal(
      chestB.hp,
      240 - 62 - 80,
      `Expected twin_claws Q flurry to deal 80 dmg to chest, remaining hp=${chestB.hp}`,
    );

    // 10c. frost_spear Basic (34), Q burst (48), and E sweep (56) each damage chest cleanly once
    const worldSpear = createRoyaleWorld(
      makeConfigs(['frost_spear', 'titan_shovel']),
      { seed: 1003 },
    );
    const [spear, otherC] = worldSpear.fighters;
    spear.x = 1360;
    spear.y = 1400;
    otherC.x = 2400;
    otherC.y = 2400;
    worldSpear.xpOrbs = [];

    const chestC = worldSpear.chests[0];
    chestC.active = true;
    chestC.opened = false;
    chestC.tier = 'golden';
    chestC.hp = 240;
    chestC.maxHp = 240;
    chestC.x = 1455;
    chestC.y = 1400;

    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, basicAttack: true }) }, 1 / 60);
    assert.equal(chestC.hp, 240 - 34);
    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, skill1: true }) }, 1 / 60);
    assert.equal(chestC.hp, 240 - 34 - 48);
    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, skill2: true }) }, 1 / 60);
    assert.equal(chestC.hp, 240 - 34 - 48 - 56);
    assert.equal(worldSpear.projectiles.length, 0);
  });

  it('11. twin_claws (glacial_flurry freeze + R + E crit) and frost_spear (wall-blocked thrust + pull E + thunder_lance Q/R) work with zero projectiles', () => {
    // 11a. twin_claws: glacial_flurry Q instant freeze (0.85s), R Bão Móng Băng Tuyết (140+ dmg + 1.1s freeze), E +25% crit vs slowed/low HP
    const worldClaws = createRoyaleWorld(
      makeConfigs(['twin_claws', 'titan_shovel']),
      { seed: 1101 },
    );
    const [claws, targetA] = worldClaws.fighters;
    applySkillChoice(claws, 'weapon_skill1_up');
    applySkillChoice(claws, 'passive_frost');
    assert.ok(claws.combos.includes('glacial_flurry'));

    claws.x = 1350;
    claws.y = 1400;
    targetA.x = 1445;
    targetA.y = 1400;
    targetA.hp = 800;
    targetA.maxHp = 800;
    worldClaws.xpOrbs = [];

    // Cast Q with glacial_flurry -> instant 0.85s freeze + multi-hit damage
    stepRoyaleWorld(worldClaws, { p1: makeInput({ aimAngle: 0, skill1: true }) }, 1 / 60);
    assert.ok(targetA.hp < 800, 'twin_claws Q should deal flurry damage');
    assert.ok(
      targetA.frozenUntil >= worldClaws.elapsedSec + 0.8,
      'glacial_flurry Q must instantly freeze hit enemy for 0.85s',
    );
    assert.equal(worldClaws.projectiles.length, 0);

    // Cast E on frozen target -> +25% bonus crit dmg (base 62 * 1.25 = 77.5 -> 78)
    claws.x = 1280;
    claws.y = 1400;
    targetA.x = 1480;
    targetA.y = 1400;
    const hpBeforeE = targetA.hp;
    stepRoyaleWorld(worldClaws, { p1: makeInput({ aimAngle: 0, skill2: true }) }, 1 / 60);
    const eDmgDealt = hpBeforeE - targetA.hp;
    assert.ok(
      eDmgDealt >= 77,
      `Expected twin_claws E crit bonus (+25% >= 77 dmg) on frozen target, got ${eDmgDealt}`,
    );
    assert.equal(worldClaws.projectiles.length, 0);

    // Cast R Overdrive (glacial_flurry) -> r=165px cryo-pounce burst (140+ dmg + 1.1s freeze, 0 projectiles)
    claws.overdriveEnergy = 100;
    claws.cooldowns.overdrive = 0;
    targetA.frozenUntil = 0;
    claws.x = 1360;
    claws.y = 1400;
    targetA.x = 1465;
    targetA.y = 1400;
    const hpBeforeR = targetA.hp;
    stepRoyaleWorld(worldClaws, { p1: makeInput({ aimAngle: 0, overdrive: true }) }, 1 / 60);
    assert.equal(claws.overdriveEnergy, 0);
    assert.ok(hpBeforeR - targetA.hp >= 140, 'glacial_flurry R must deal >= 140 burst damage');
    assert.ok(
      targetA.frozenUntil >= worldClaws.elapsedSec + 1.05,
      'glacial_flurry R must freeze hit enemy for 1.1s',
    );
    assert.equal(worldClaws.projectiles.length, 0);

    // 11b. frost_spear: Basic piercing hits 2 lined-up enemies AND is blocked by solid walls
    const worldSpear = createRoyaleWorld(
      makeConfigs(['frost_spear', 'titan_shovel', 'frostblade']),
      { seed: 1102 },
    );
    const [spear, foe1, foe2] = worldSpear.fighters;
    spear.x = 1320;
    spear.y = 1400;
    foe1.x = 1380;
    foe1.y = 1400;
    foe2.x = 1435;
    foe2.y = 1400;
    foe1.hp = 600;
    foe1.maxHp = 600;
    foe2.hp = 600;
    foe2.maxHp = 600;
    worldSpear.xpOrbs = [];

    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, basicAttack: true }) }, 1 / 60);
    assert.equal(foe1.hp, 600 - 34, 'frost_spear Basic should pierce first enemy');
    assert.equal(foe2.hp, 600 - 34, 'frost_spear Basic should pierce second enemy in line');

    // Place a solid wall between spear and foe1 -> thrust MUST be blocked!
    const wall = ROYALE_OBSTACLES.find((o) => o.blocksProjectiles && o.w <= 60)!;
    spear.cooldowns.basic = 0;
    spear.x = wall.x - spear.radius - 4;
    spear.y = wall.y + wall.h * 0.5;
    foe1.x = wall.x + wall.w + foe1.radius + 4;
    foe1.y = wall.y + wall.h * 0.5;
    const hpBehindWall = foe1.hp;
    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, basicAttack: true }) }, 1 / 60);
    assert.equal(
      foe1.hp,
      hpBehindWall,
      'frost_spear Basic thrust must be blocked by solid walls',
    );

    // 11c. frost_spear E pulls enemy inward in 270° arc
    spear.x = 1350;
    spear.y = 1400;
    foe1.x = 1470; // 120px away (inside r=138px)
    foe1.y = 1400;
    const distBeforePull = Math.hypot(foe1.x - spear.x, foe1.y - spear.y);
    const hpBeforePull = foe1.hp;
    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, skill2: true }) }, 1 / 60);
    const distAfterPull = Math.hypot(foe1.x - spear.x, foe1.y - spear.y);
    assert.ok(foe1.hp < hpBeforePull, 'frost_spear E must damage enemy');
    assert.ok(
      distAfterPull < distBeforePull - 30,
      `frost_spear E must pull enemy inward (before=${distBeforePull}, after=${distAfterPull})`,
    );

    // 11d. frost_spear thunder_lance Q zaps & silences dash, and R Overdrive spawns storm_vortex with shockwave
    applySkillChoice(spear, 'weapon_skill1_up');
    applySkillChoice(spear, 'passive_volt');
    assert.ok(spear.combos.includes('thunder_lance'));

    spear.x = 1400;
    spear.y = 1400;
    foe1.x = 1480;
    foe1.y = 1400;
    foe1.hp = 800;
    foe1.maxHp = 800;
    foe1.silenceDashUntil = 0;

    stepDuration(worldSpear, 0.5, (i) => ({
      p1: makeInput({ aimAngle: 0, skill1: i === 0 }),
    }));
    assert.ok(foe1.silenceDashUntil > worldSpear.elapsedSec, 'thunder_lance Q must silence enemy dashes');
    assert.ok(
      worldSpear.hazards.some((h) => h.kind === 'frost_zone' && h.isCombo && h.silencesDash),
      'thunder_lance Q must create combo frost_zone hazard centered on cast spot',
    );
    assert.ok(
      worldSpear.fx.some((fx) => fx.kind === 'lightning_arc'),
      'thunder_lance Q should zap enemies with lightning_arc',
    );

    spear.overdriveEnergy = 100;
    spear.cooldowns.overdrive = 0;
    const hpBeforeSpearR = foe1.hp;
    stepRoyaleWorld(worldSpear, { p1: makeInput({ aimAngle: 0, overdrive: true }) }, 1 / 60);
    assert.equal(spear.overdriveEnergy, 0);
    assert.ok(hpBeforeSpearR - foe1.hp >= 125, 'thunder_lance R shockwave must deal >= 125 dmg');
    assert.ok(
      worldSpear.hazards.some((h) => h.kind === 'storm_vortex' && h.silencesDash),
      'thunder_lance R must spawn Giant storm_vortex centered on wielder',
    );
    assert.equal(worldSpear.projectiles.length, 0, 'Zero projectiles spawned across all pure-melee abilities');
  });

  it('12. normal (medium) bot never dumps multiple skills on one tick and enforces combo spacing & relaxed speed', () => {
    const world = createRoyaleWorld(
      [
        { id: 'bot1', name: 'Normal Bot', animal: 'dog', weaponId: 'frostblade', isBot: true, difficulty: 'medium' },
        { id: 'human', name: 'Player', animal: 'cat', weaponId: 'titan_shovel', isBot: false },
      ],
      { seed: 1201, difficulty: 'medium' },
    );
    const [bot, human] = world.fighters;
    applySkillChoice(bot, 'weapon_skill1_up');
    applySkillChoice(bot, 'passive_volt');
    bot.overdriveEnergy = 100;
    bot.cooldowns.overdrive = 0;
    bot.x = 1400;
    bot.y = 1400;
    human.x = 1495;
    human.y = 1400;

    // Sweep elapsedSec across full cadence cycle: at most 1 active ability may fire per tick, and move speed is scaled (< 0.92)
    let sawSkillCast = false;
    for (let step = 0; step < 60; step++) {
      world.elapsedSec = step * 0.1;
      const inp = computeBotInput(world, bot, 1 / 60);
      const abilityCount =
        Number(inp.skill1) + Number(inp.skill2) + Number(inp.dash) + Number(inp.overdrive);
      assert.ok(
        abilityCount <= 1,
        `Bot fired ${abilityCount} abilities simultaneously at t=${world.elapsedSec.toFixed(1)}s`,
      );
      if (abilityCount === 1) sawSkillCast = true;
      const moveMag = Math.hypot(inp.moveX, inp.moveY);
      assert.ok(moveMag <= 0.92, `Normal bot move magnitude ${moveMag} should be relaxed (<= 0.92)`);
    }
    assert.ok(sawSkillCast, 'Normal bot should still cast abilities during its cadence window');

    // Immediately after using Q (0.2s ago), combo spacing (1.45s) blocks chaining E or R
    bot.cooldowns.skill1 = 4.5 * 0.88 - 0.2;
    bot.cooldowns.skill2 = 0;
    bot.cooldowns.dash = 0;
    bot.overdriveEnergy = 100;
    for (let step = 0; step < 40; step++) {
      world.elapsedSec = step * 0.1;
      const inp = computeBotInput(world, bot, 1 / 60);
      assert.equal(inp.skill2, false, 'Normal bot must not chain E right after Q');
      assert.equal(inp.overdrive, false, 'Normal bot must not chain R right after Q');
      assert.equal(inp.dash, false, 'Normal bot must not chain Dash right after Q');
    }
  });
});
