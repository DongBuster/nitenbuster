import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  COMBO_OFFER_WEIGHT_MULTIPLIER,
  applySkillChoice,
  computeDerivedStats,
  findPotentialComboForSkill,
  generateSkillOffers,
} from '../skills.ts';
import { ROYALE_SKILLS } from '../catalog.ts';
import type { RoyaleFighterEntity, RoyaleSkillId } from '../types.ts';

function makeFighter(
  overrides: Partial<RoyaleFighterEntity> & { id?: string } = {},
): RoyaleFighterEntity {
  return {
    id: overrides.id ?? 'f1',
    name: overrides.name ?? 'Player',
    animal: 'cat',
    weaponId: 'frostblade',
    isBot: false,
    x: 1400,
    y: 1400,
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
    cp: 120,
    peakCp: 120,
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

function createSeededRng(seed = 123456789): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('Weapon Royale skill drafting, synergy combos & derived stats', () => {
  it('finds potential unactivated combos for candidate skills and respects weapon matching', () => {
    assert.equal(
      findPotentialComboForSkill('frostblade', { weapon_skill1_up: 1 }, 'passive_volt'),
      'stormblade',
    );
    assert.equal(
      findPotentialComboForSkill('titan_shovel', { weapon_skill1_up: 1 }, 'passive_volt'),
      null,
    );
    assert.equal(
      findPotentialComboForSkill('frost_spear', { weapon_skill1_up: 1 }, 'passive_volt'),
      'thunder_lance',
    );
    assert.equal(
      findPotentialComboForSkill('titan_shovel', { weapon_skill1_up: 1 }, 'passive_blaze'),
      'magma_quake',
    );
    assert.equal(
      findPotentialComboForSkill('twin_claws', { weapon_skill1_up: 1 }, 'passive_frost'),
      'glacial_flurry',
    );
    assert.equal(
      findPotentialComboForSkill('twin_claws', { passive_phantom: 1 }, 'passive_blaze'),
      'phantom_bomb',
    );

    // Already owning candidate skill (>= 1) does not newly complete an unactivated combo
    assert.equal(
      findPotentialComboForSkill(
        'frostblade',
        { weapon_skill1_up: 1, passive_volt: 1 },
        'passive_volt',
      ),
      null,
    );
    // Neither skill owned -> null
    assert.equal(findPotentialComboForSkill('frostblade', {}, 'passive_volt'), null);
  });

  it('generates up to 3 distinct valid offers guaranteeing >= 1 weapon augment and >= 1 passive when both pools exist', () => {
    const rng = createSeededRng(42);
    const fighter = makeFighter({
      weaponId: 'frostblade',
      skills: {
        weapon_tempo: 3, // maxed -> must be excluded
        passive_magnet: 3, // maxed -> must be excluded
      },
    });

    for (let trial = 0; trial < 40; trial++) {
      const offers = generateSkillOffers(fighter, rng);
      assert.equal(offers.length, 3);

      const ids = offers.map((o) => o.skillId);
      assert.equal(new Set(ids).size, 3);
      assert.ok(!ids.includes('weapon_tempo'));
      assert.ok(!ids.includes('passive_magnet'));

      let hasWeapon = false;
      let hasPassive = false;
      for (const offer of offers) {
        const spec = ROYALE_SKILLS[offer.skillId];
        if (spec.category === 'weapon_augment') hasWeapon = true;
        if (spec.category === 'passive') hasPassive = true;
        assert.equal(offer.currentLevel, fighter.skills[offer.skillId] ?? 0);
        assert.equal(offer.nextLevel, offer.currentLevel + 1);
      }
      assert.equal(hasWeapon, true);
      assert.equal(hasPassive, true);
    }

    // When only 2 total skills remain unmaxed, returns 2 offers
    const nearlyMaxed = makeFighter({
      skills: {
        weapon_skill1_up: 3,
        weapon_skill2_up: 3,
        weapon_tempo: 3,
        weapon_resonance: 2, // eligible weapon augment
        passive_frost: 3,
        passive_volt: 3,
        passive_blaze: 3,
        passive_vamp: 3,
        passive_phantom: 3,
        passive_aegis: 3,
        passive_magnet: 3,
        passive_hunter: 1, // eligible passive
      },
    });
    const twoOffers = generateSkillOffers(nearlyMaxed, rng);
    assert.equal(twoOffers.length, 2);
    assert.deepEqual(
      twoOffers.map((o) => o.skillId).sort(),
      ['passive_hunter', 'weapon_resonance'],
    );

    // When all skills are maxed, returns []
    const allMaxed = makeFighter({
      skills: {
        weapon_skill1_up: 3,
        weapon_skill2_up: 3,
        weapon_tempo: 3,
        weapon_resonance: 3,
        passive_frost: 3,
        passive_volt: 3,
        passive_blaze: 3,
        passive_vamp: 3,
        passive_phantom: 3,
        passive_aegis: 3,
        passive_magnet: 3,
        passive_hunter: 3,
      },
    });
    assert.deepEqual(generateSkillOffers(allMaxed, rng), []);
  });

  it('tags combo-completing offers and boosts their draft weight by 2.2x', () => {
    assert.equal(COMBO_OFFER_WEIGHT_MULTIPLIER, 2.2);

    const rng = createSeededRng(999);
    const fighter = makeFighter({
      weaponId: 'frostblade',
      skills: {
        weapon_skill1_up: 1, // passive_volt completes stormblade!
      },
    });

    let voltCount = 0;
    let hunterCount = 0;
    const trials = 2500;

    for (let i = 0; i < trials; i++) {
      const offers = generateSkillOffers(fighter, rng);
      const voltOffer = offers.find((o) => o.skillId === 'passive_volt');
      if (voltOffer) {
        voltCount++;
        assert.equal(voltOffer.completesComboId, 'stormblade');
      }
      const hunterOffer = offers.find((o) => o.skillId === 'passive_hunter');
      if (hunterOffer) {
        hunterCount++;
        assert.equal(hunterOffer.completesComboId, null);
      }
    }

    // passive_volt has 2.2x weight in passive pool and remaining pool, so it must appear significantly more often than passive_hunter
    assert.ok(
      voltCount > hunterCount * 1.5,
      `Expected combo completer passive_volt (${voltCount}) to appear far more often than passive_hunter (${hunterCount})`,
    );
  });

  it('applies skill choice, unlocks synergy combos, and updates CP and peakCp', () => {
    const fighter = makeFighter({
      weaponId: 'frostblade',
      level: 3,
      kills: 1,
      cp: 510,
      peakCp: 510,
    });

    const first = applySkillChoice(fighter, 'weapon_skill1_up');
    assert.deepEqual(first, {
      applied: true,
      newLevel: 1,
      unlockedCombos: [],
    });
    assert.equal(fighter.skills.weapon_skill1_up, 1);
    assert.deepEqual(fighter.combos, []);
    // Lv3 (360) + 1 skill (85) + 0 combos + 1 kill (150) = 595
    assert.equal(fighter.cp, 595);
    assert.equal(fighter.peakCp, 595);

    const second = applySkillChoice(fighter, 'passive_volt');
    assert.deepEqual(second, {
      applied: true,
      newLevel: 1,
      unlockedCombos: ['stormblade'],
    });
    assert.deepEqual(fighter.combos, ['stormblade']);
    // Lv3 (360) + 2 skills (170) + 1 combo (350) + 1 kill (150) = 1030
    assert.equal(fighter.cp, 1030);
    assert.equal(fighter.peakCp, 1030);

    // Upgrade to max level 3 and ensure level 4 is rejected
    assert.equal(applySkillChoice(fighter, 'passive_volt').newLevel, 2);
    assert.equal(applySkillChoice(fighter, 'passive_volt').newLevel, 3);
    const rejected = applySkillChoice(fighter, 'passive_volt');
    assert.deepEqual(rejected, {
      applied: false,
      newLevel: 3,
      unlockedCombos: [],
    });
    assert.equal(fighter.skills.passive_volt, 3);

    // Invalid skill id rejected safely
    const invalid = applySkillChoice(fighter, 'nonexistent' as RoyaleSkillId);
    assert.deepEqual(invalid, {
      applied: false,
      newLevel: 0,
      unlockedCombos: [],
    });
  });

  it('computes exact derived stats for all weapon augments, passives, combos, and Most Wanted', () => {
    const base = computeDerivedStats(makeFighter({ hp: 260, maxHp: 260 }));
    assert.equal(base.skill1DamageMult, 1);
    assert.equal(base.skill1CooldownMult, 1);
    assert.equal(base.skill1AreaMult, 1);
    assert.equal(base.skill1BoltBonus, 0);
    assert.equal(base.skill2DamageMult, 1);
    assert.equal(base.skill2CooldownMult, 1);
    assert.equal(base.skill2ControlRangeMult, 1);
    assert.equal(base.attackSpeedMult, 1);
    assert.equal(base.basicRangeMult, 1);
    assert.equal(base.resonanceBonusDamage, 0);
    assert.equal(base.frostSlowRatio, 0);
    assert.equal(base.voltChainTargets, 0);
    assert.equal(base.blazeBurnDps, 0);
    assert.equal(base.omnivampRatio, 0);
    assert.equal(base.dashDistanceMult, 1);
    assert.equal(base.dashCooldownMult, 1);
    assert.equal(base.aegisShieldRatio, 0);
    assert.equal(base.pickupRadiusMult, 1);
    assert.equal(base.xpGainMult, 1);
    assert.equal(base.higherCpBonusDamageRatio, 0);
    assert.equal(base.overdriveChargeMult, 1);
    assert.equal(base.mostWantedOutOfCombatSpeedBonus, 0);

    const kitted = makeFighter({
      weaponId: 'twin_claws',
      hp: 90,
      maxHp: 260, // < 40% HP (104)
      isMostWanted: true,
      skills: {
        weapon_skill1_up: 2,
        weapon_skill2_up: 3,
        weapon_tempo: 2,
        weapon_resonance: 3,
        passive_frost: 3,
        passive_volt: 2,
        passive_blaze: 2,
        passive_vamp: 3,
        passive_phantom: 2,
        passive_aegis: 3,
        passive_magnet: 3,
        passive_hunter: 2,
      },
      combos: ['glacial_flurry', 'king_slayer'],
    });

    const stats = computeDerivedStats(kitted);
    assert.ok(Math.abs(stats.skill1DamageMult - 1.44) < 1e-9);
    assert.ok(Math.abs(stats.skill1AreaMult - 1.3) < 1e-9);
    assert.equal(stats.skill1BoltBonus, 2);
    assert.ok(Math.abs(stats.skill1CooldownMult - 0.76) < 1e-9);

    assert.ok(Math.abs(stats.skill2DamageMult - 1.72) < 1e-9);
    assert.ok(Math.abs(stats.skill2ControlRangeMult - 1.54) < 1e-9);
    assert.ok(Math.abs(stats.skill2CooldownMult - 0.64) < 1e-9);

    // weapon_tempo Lv2 (+32%) + passive_vamp low HP (<40%) (+25%) = 1.57
    assert.ok(Math.abs(stats.attackSpeedMult - 1.57) < 1e-9);
    assert.equal(stats.lowHpAttackSpeedActive, true);
    assert.equal(stats.lowHpAttackSpeedBonus, 0.25);
    assert.ok(Math.abs(stats.basicRangeMult - 1.24) < 1e-9);
    assert.equal(stats.resonanceBonusDamage, 75);

    assert.equal(stats.frostSlowRatio, 0.34);
    assert.equal(stats.frostFreezeStacks, 4);
    assert.equal(stats.frostFreezeDurationSec, 0.75);

    assert.equal(stats.voltChainTargets, 3);
    assert.equal(stats.voltChainDamage, 34);

    assert.equal(stats.blazeBurnDps, 16);
    assert.equal(stats.blazeBurnDurationSec, 3);
    assert.equal(stats.blazeDeathExplosionDamage, 70);

    assert.equal(stats.omnivampRatio, 0.2);

    assert.equal(stats.dashDistanceMult, 1.38);
    assert.equal(stats.dashCooldownMult, 0.85);
    assert.equal(stats.dashShimmerDurationSec, 0.6);

    assert.equal(stats.aegisShieldRatio, 0.28);
    assert.equal(stats.aegisRegenIntervalSec, 12);

    assert.equal(stats.pickupRadiusMult, 2.6);
    assert.equal(stats.xpGainMult, 1.5);

    assert.equal(stats.higherCpBonusDamageRatio, 0.24);

    assert.equal(stats.mostWantedBonusDamageRatio, 0.35);
    assert.equal(stats.kingSlayerSlowRatio, 0.45);
    assert.equal(stats.overdriveChargeMult, 1.15);
    assert.equal(stats.mostWantedOutOfCombatSpeedBonus, 0.1);
  });
});
