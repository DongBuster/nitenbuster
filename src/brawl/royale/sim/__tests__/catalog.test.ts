import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  ROYALE_COMBOS,
  ROYALE_MAX_LEVEL,
  ROYALE_SKILLS,
  ROYALE_WEAPONS,
  ROYALE_XP_TABLE,
  getActiveCombosForFighter,
  getComboSpec,
  getSkillSpec,
  getWeaponSpec,
  getXpForNextLevel,
} from '../catalog.ts';
import type {
  RoyaleComboId,
  RoyaleSkillId,
  RoyaleWeaponId,
} from '../types.ts';

describe('Weapon Royale catalog & XP curve', () => {
  it('defines all 4 pure-melee weapons with valid positive combat stats', () => {
    const expectedIds: RoyaleWeaponId[] = [
      'frostblade',
      'titan_shovel',
      'twin_claws',
      'frost_spear',
    ];

    assert.equal(Object.keys(ROYALE_WEAPONS).length, 4);

    for (const id of expectedIds) {
      const weapon = getWeaponSpec(id);
      assert.equal(weapon.id, id);
      assert.ok(weapon.name.length > 0);
      assert.ok(weapon.role.length > 0);
      assert.ok(weapon.basic.cooldownSec > 0);
      assert.ok(weapon.basic.damage > 0);
      assert.ok(weapon.basic.range > 0);
      assert.equal(weapon.basic.projectileSpeed, undefined);
      assert.ok(weapon.skill1.cooldownSec > 0);
      assert.ok(weapon.skill1.damage > 0);
      assert.equal(weapon.skill1.projectileSpeed, undefined);
      assert.ok(weapon.skill2.cooldownSec > 0);
      assert.ok(weapon.skill2.damage > 0);
      assert.equal(weapon.skill2.projectileSpeed, undefined);
    }

    assert.deepEqual(getWeaponSpec('frostblade').basic.comboDamages, [26, 28, 38]);
    assert.deepEqual(getWeaponSpec('twin_claws').basic.comboDamages, [21, 23, 30]);
    assert.equal(getWeaponSpec('twin_claws').basic.range, 76);
    assert.equal(getWeaponSpec('frost_spear').basic.range, 122);
    assert.equal(getWeaponSpec('frost_spear').basic.lineHalfWidth, 22);
  });

  it('defines all 12 skills (4 weapon augments + 8 passives) with maxLevel = 3', () => {
    const expectedSkills: RoyaleSkillId[] = [
      'weapon_skill1_up',
      'weapon_skill2_up',
      'weapon_tempo',
      'weapon_resonance',
      'passive_frost',
      'passive_volt',
      'passive_blaze',
      'passive_vamp',
      'passive_phantom',
      'passive_aegis',
      'passive_magnet',
      'passive_hunter',
    ];

    assert.equal(Object.keys(ROYALE_SKILLS).length, 12);

    let weaponAugments = 0;
    let passives = 0;

    for (const id of expectedSkills) {
      const skill = getSkillSpec(id);
      assert.equal(skill.id, id);
      assert.equal(skill.maxLevel, 3);
      assert.ok(skill.name.length > 0);
      assert.ok(skill.description.length > 0);
      if (skill.category === 'weapon_augment') weaponAugments++;
      if (skill.category === 'passive') passives++;
    }

    assert.equal(weaponAugments, 4);
    assert.equal(passives, 8);
  });

  it('defines all 8 synergy combos and unlocks weapon-specific vs universal combos properly', () => {
    const expectedCombos: RoyaleComboId[] = [
      'stormblade',
      'magma_quake',
      'glacial_flurry',
      'thunder_lance',
      'phantom_bomb',
      'immortal_fury',
      'mist_assassin',
      'king_slayer',
    ];

    assert.equal(Object.keys(ROYALE_COMBOS).length, 8);
    for (const id of expectedCombos) {
      const combo = getComboSpec(id);
      assert.equal(combo.id, id);
      assert.equal(combo.requiredSkills.length, 2);
      assert.ok(combo.bonusCp > 0);
    }

    // Weapon-specific combo requires matching weapon AND both skills >= 1
    assert.deepEqual(
      getActiveCombosForFighter('frostblade', {
        weapon_skill1_up: 1,
        passive_volt: 1,
      }),
      ['stormblade'],
    );
    assert.deepEqual(
      getActiveCombosForFighter('titan_shovel', {
        weapon_skill1_up: 1,
        passive_volt: 1,
      }),
      [],
    );
    assert.deepEqual(
      getActiveCombosForFighter('titan_shovel', {
        weapon_skill1_up: 2,
        passive_blaze: 1,
      }),
      ['magma_quake'],
    );
    assert.deepEqual(
      getActiveCombosForFighter('twin_claws', {
        weapon_skill1_up: 1,
        passive_frost: 1,
      }),
      ['glacial_flurry'],
    );
    assert.deepEqual(
      getActiveCombosForFighter('frost_spear', {
        weapon_skill1_up: 1,
        passive_volt: 1,
      }),
      ['thunder_lance'],
    );

    // Universal combos work with any weapon
    const allWeapons: RoyaleWeaponId[] = [
      'frostblade',
      'titan_shovel',
      'twin_claws',
      'frost_spear',
    ];
    for (const weaponId of allWeapons) {
      assert.deepEqual(
        getActiveCombosForFighter(weaponId, {
          passive_phantom: 1,
          passive_blaze: 1,
        }),
        ['phantom_bomb'],
      );
      assert.deepEqual(
        getActiveCombosForFighter(weaponId, {
          passive_vamp: 1,
          passive_aegis: 1,
        }),
        ['immortal_fury'],
      );
      assert.deepEqual(
        getActiveCombosForFighter(weaponId, {
          weapon_skill2_up: 1,
          passive_phantom: 1,
        }),
        ['mist_assassin'],
      );
      assert.deepEqual(
        getActiveCombosForFighter(weaponId, {
          passive_hunter: 1,
          passive_frost: 1,
        }),
        ['king_slayer'],
      );
    }

    // Missing or zero-level skills must not unlock combos
    assert.deepEqual(
      getActiveCombosForFighter('frostblade', {
        weapon_skill1_up: 1,
        passive_volt: 0,
      }),
      [],
    );
  });

  it('defines exact XP curve up to ROYALE_MAX_LEVEL = 12', () => {
    assert.equal(ROYALE_MAX_LEVEL, 12);
    assert.equal(ROYALE_XP_TABLE.length, 11);
    assert.equal(getXpForNextLevel(1), 80);
    assert.equal(getXpForNextLevel(2), 120);
    assert.equal(getXpForNextLevel(11), 940);
    assert.equal(getXpForNextLevel(12), 0);
    assert.equal(getXpForNextLevel(13), 0);
    assert.equal(getXpForNextLevel(0), 0);

    for (let lvl = 2; lvl < ROYALE_MAX_LEVEL; lvl++) {
      assert.ok(
        getXpForNextLevel(lvl) > getXpForNextLevel(lvl - 1),
        `XP for level ${lvl} should exceed level ${lvl - 1}`,
      );
    }
  });
});
