import {
  ROYALE_COMBOS,
  ROYALE_COMBO_IDS,
  ROYALE_SKILLS,
  ROYALE_SKILL_IDS,
  getActiveCombosForFighter,
} from './catalog.ts';
import { computeCombatPower } from './combatPower.ts';
import type {
  RoyaleComboId,
  RoyaleFighterEntity,
  RoyaleSkillId,
  RoyaleSkillOffer,
  RoyaleWeaponId,
} from './types.ts';

export const COMBO_OFFER_WEIGHT_MULTIPLIER = 2.2;
export const SKILL_OFFER_COUNT = 3;

const RESONANCE_DAMAGE_BY_LEVEL = [0, 35, 55, 75] as const;
const FROST_SLOW_BY_LEVEL = [0, 0.18, 0.26, 0.34] as const;
const VOLT_TARGETS_BY_LEVEL = [0, 2, 3, 4] as const;
const VOLT_DAMAGE_BY_LEVEL = [0, 22, 34, 48] as const;
const BLAZE_DPS_BY_LEVEL = [0, 10, 16, 22] as const;
const OMNIVAMP_BY_LEVEL = [0, 0.1, 0.15, 0.2] as const;
const DASH_DIST_MULT_BY_LEVEL = [1, 1.25, 1.38, 1.5] as const;
const AEGIS_SHIELD_BY_LEVEL = [0, 0.16, 0.22, 0.28] as const;
const PICKUP_RADIUS_MULT_BY_LEVEL = [1, 1.65, 2.1, 2.6] as const;
const XP_GAIN_MULT_BY_LEVEL = [1, 1.2, 1.35, 1.5] as const;
const HUNTER_BONUS_BY_LEVEL = [0, 0.16, 0.24, 0.32] as const;

export interface RoyaleDerivedStats {
  skill1DamageMult: number;
  skill1AreaMult: number;
  skill1BoltBonus: number;
  skill1CooldownMult: number;

  skill2DamageMult: number;
  skill2ControlRangeMult: number;
  skill2CooldownMult: number;

  attackSpeedMult: number;
  basicRangeMult: number;
  resonanceBonusDamage: number;

  frostSlowRatio: number;
  frostFreezeStacks: number;
  frostFreezeDurationSec: number;

  voltChainTargets: number;
  voltChainDamage: number;

  blazeBurnDps: number;
  blazeBurnDurationSec: number;
  blazeDeathExplosionDamage: number;

  omnivampRatio: number;
  lowHpAttackSpeedBonus: number;
  lowHpAttackSpeedActive: boolean;

  dashDistanceMult: number;
  dashCooldownMult: number;
  dashShimmerDurationSec: number;

  aegisShieldRatio: number;
  aegisRegenIntervalSec: number;

  pickupRadiusMult: number;
  xpGainMult: number;

  higherCpBonusDamageRatio: number;

  mostWantedBonusDamageRatio: number;
  kingSlayerSlowRatio: number;
  overdriveChargeMult: number;
  mostWantedOutOfCombatSpeedBonus: number;
}

export type SkillDraftFighterInput = Pick<
  RoyaleFighterEntity,
  'weaponId' | 'skills'
>;

export type ApplySkillFighterInput = Pick<
  RoyaleFighterEntity,
  'weaponId' | 'level' | 'skills' | 'combos' | 'kills' | 'cp' | 'peakCp'
>;

export type DerivedStatsFighterInput = Pick<RoyaleFighterEntity, 'skills'> &
  Partial<
    Pick<
      RoyaleFighterEntity,
      'weaponId' | 'combos' | 'hp' | 'maxHp' | 'isMostWanted'
    >
  >;

export interface ApplySkillChoiceResult {
  applied: boolean;
  newLevel: number;
  unlockedCombos: RoyaleComboId[];
}

interface WeightedOfferCandidate {
  offer: RoyaleSkillOffer;
  category: 'weapon_augment' | 'passive';
  weight: number;
}

function clampSkillLevel(level: number | undefined): number {
  if (!level || level <= 0) return 0;
  return Math.min(3, Math.floor(level));
}

function pickWeightedIndex(
  candidates: readonly WeightedOfferCandidate[],
  rng: () => number,
): number {
  let totalWeight = 0;
  for (const item of candidates) {
    totalWeight += item.weight;
  }
  if (totalWeight <= 0) return 0;

  const clampedRoll = Math.max(0, Math.min(0.999999999, rng()));
  let remaining = clampedRoll * totalWeight;
  for (let i = 0; i < candidates.length; i++) {
    remaining -= candidates[i].weight;
    if (remaining < 0) return i;
  }
  return candidates.length - 1;
}

function takeWeightedCandidate(
  pool: WeightedOfferCandidate[],
  rng: () => number,
): WeightedOfferCandidate {
  const index = pickWeightedIndex(pool, rng);
  const [picked] = pool.splice(index, 1);
  return picked;
}

function shuffleInPlace<T>(items: T[], rng: () => number): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.max(0, Math.min(0.999999999, rng())) * (i + 1));
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
  return items;
}

/**
 * Returns an unactivated combo ID that picking `candidateSkillId` (0 -> 1)
 * would immediately complete for the fighter's weapon and current skills.
 */
export function findPotentialComboForSkill(
  weaponId: RoyaleWeaponId,
  skills: Partial<Record<RoyaleSkillId, number>>,
  candidateSkillId: RoyaleSkillId,
): RoyaleComboId | null {
  if ((skills[candidateSkillId] ?? 0) >= 1) return null;

  for (const comboId of ROYALE_COMBO_IDS) {
    const combo = ROYALE_COMBOS[comboId];
    if (combo.weaponId && combo.weaponId !== weaponId) continue;
    const [reqA, reqB] = combo.requiredSkills;
    if (reqA === candidateSkillId && (skills[reqB] ?? 0) >= 1) {
      return comboId;
    }
    if (reqB === candidateSkillId && (skills[reqA] ?? 0) >= 1) {
      return comboId;
    }
  }

  return null;
}

/**
 * Generates up to 3 distinct level-up skill offers excluding maxed skills.
 * Guarantees at least 1 Weapon Augment and 1 Universal Passive when both pools
 * have eligible skills, and weights combo-completing skills by 2.2x.
 */
export function generateSkillOffers(
  fighter: SkillDraftFighterInput,
  rng: () => number = Math.random,
): RoyaleSkillOffer[] {
  const eligible: WeightedOfferCandidate[] = [];

  for (const skillId of ROYALE_SKILL_IDS) {
    const spec = ROYALE_SKILLS[skillId];
    const currentLevel = fighter.skills[skillId] ?? 0;
    if (currentLevel >= spec.maxLevel) continue;

    const completesComboId = findPotentialComboForSkill(
      fighter.weaponId,
      fighter.skills,
      skillId,
    );

    eligible.push({
      offer: {
        skillId,
        currentLevel,
        nextLevel: currentLevel + 1,
        completesComboId,
      },
      category: spec.category,
      weight: completesComboId !== null ? COMBO_OFFER_WEIGHT_MULTIPLIER : 1,
    });
  }

  if (eligible.length === 0) return [];

  const targetCount = Math.min(SKILL_OFFER_COUNT, eligible.length);
  const weaponPool = eligible.filter((c) => c.category === 'weapon_augment');
  const passivePool = eligible.filter((c) => c.category === 'passive');

  const picked: RoyaleSkillOffer[] = [];
  const pickedIds = new Set<RoyaleSkillId>();

  if (weaponPool.length > 0 && passivePool.length > 0) {
    const weaponPick = takeWeightedCandidate(weaponPool, rng);
    picked.push(weaponPick.offer);
    pickedIds.add(weaponPick.offer.skillId);

    const passivePick = takeWeightedCandidate(passivePool, rng);
    picked.push(passivePick.offer);
    pickedIds.add(passivePick.offer.skillId);
  }

  const remainingPool = eligible.filter((c) => !pickedIds.has(c.offer.skillId));
  while (picked.length < targetCount && remainingPool.length > 0) {
    const nextPick = takeWeightedCandidate(remainingPool, rng);
    picked.push(nextPick.offer);
    pickedIds.add(nextPick.offer.skillId);
  }

  return shuffleInPlace(picked, rng);
}

/**
 * Applies a chosen skill upgrade to a fighter, recomputing active Synergy Combos,
 * newly unlocked combos, and updated Combat Power.
 */
export function applySkillChoice(
  fighter: ApplySkillFighterInput,
  skillId: RoyaleSkillId,
): ApplySkillChoiceResult {
  if (!Object.prototype.hasOwnProperty.call(ROYALE_SKILLS, skillId)) {
    return { applied: false, newLevel: 0, unlockedCombos: [] };
  }

  const spec = ROYALE_SKILLS[skillId];
  const currentLevel = fighter.skills[skillId] ?? 0;
  if (currentLevel >= spec.maxLevel) {
    return { applied: false, newLevel: currentLevel, unlockedCombos: [] };
  }

  const newLevel = currentLevel + 1;
  fighter.skills[skillId] = newLevel;

  const previousCombos = new Set(fighter.combos);
  const nextCombos = getActiveCombosForFighter(fighter.weaponId, fighter.skills);
  const unlockedCombos = nextCombos.filter((id) => !previousCombos.has(id));
  fighter.combos = nextCombos;

  fighter.cp = computeCombatPower(fighter);
  fighter.peakCp = Math.max(fighter.peakCp, fighter.cp);

  return {
    applied: true,
    newLevel,
    unlockedCombos,
  };
}

/**
 * Aggregates all skill, synergy combo, and Most Wanted stat modifiers for combat simulation.
 */
export function computeDerivedStats(
  fighter: DerivedStatsFighterInput,
): RoyaleDerivedStats {
  const skills = fighter.skills;

  const s1Lv = clampSkillLevel(skills.weapon_skill1_up);
  const s2Lv = clampSkillLevel(skills.weapon_skill2_up);
  const tempoLv = clampSkillLevel(skills.weapon_tempo);
  const resonanceLv = clampSkillLevel(skills.weapon_resonance);

  const frostLv = clampSkillLevel(skills.passive_frost);
  const voltLv = clampSkillLevel(skills.passive_volt);
  const blazeLv = clampSkillLevel(skills.passive_blaze);
  const vampLv = clampSkillLevel(skills.passive_vamp);
  const phantomLv = clampSkillLevel(skills.passive_phantom);
  const aegisLv = clampSkillLevel(skills.passive_aegis);
  const magnetLv = clampSkillLevel(skills.passive_magnet);
  const hunterLv = clampSkillLevel(skills.passive_hunter);

  const maxHp = fighter.maxHp ?? 260;
  const hp = fighter.hp ?? maxHp;
  const lowHpAttackSpeedBonus = vampLv > 0 ? 0.25 : 0;
  const lowHpAttackSpeedActive = vampLv > 0 && maxHp > 0 && hp < maxHp * 0.4;

  const activeCombos =
    fighter.combos ??
    (fighter.weaponId
      ? getActiveCombosForFighter(fighter.weaponId, skills)
      : []);
  const hasKingSlayer = activeCombos.includes('king_slayer');
  const isMostWanted = Boolean(fighter.isMostWanted);

  return {
    skill1DamageMult: 1 + 0.22 * s1Lv,
    skill1AreaMult: 1 + 0.15 * s1Lv,
    skill1BoltBonus: s1Lv,
    skill1CooldownMult: 1 - 0.12 * s1Lv,

    skill2DamageMult: 1 + 0.24 * s2Lv,
    skill2ControlRangeMult: 1 + 0.18 * s2Lv,
    skill2CooldownMult: 1 - 0.12 * s2Lv,

    attackSpeedMult: 1 + 0.16 * tempoLv + (lowHpAttackSpeedActive ? 0.25 : 0),
    basicRangeMult: 1 + 0.12 * tempoLv,
    resonanceBonusDamage: RESONANCE_DAMAGE_BY_LEVEL[resonanceLv],

    frostSlowRatio: FROST_SLOW_BY_LEVEL[frostLv],
    frostFreezeStacks: frostLv > 0 ? 4 : 0,
    frostFreezeDurationSec: frostLv > 0 ? 0.75 : 0,

    voltChainTargets: VOLT_TARGETS_BY_LEVEL[voltLv],
    voltChainDamage: VOLT_DAMAGE_BY_LEVEL[voltLv],

    blazeBurnDps: BLAZE_DPS_BY_LEVEL[blazeLv],
    blazeBurnDurationSec: blazeLv > 0 ? 3 : 0,
    blazeDeathExplosionDamage: blazeLv > 0 ? 70 : 0,

    omnivampRatio: OMNIVAMP_BY_LEVEL[vampLv],
    lowHpAttackSpeedBonus,
    lowHpAttackSpeedActive,

    dashDistanceMult: DASH_DIST_MULT_BY_LEVEL[phantomLv],
    dashCooldownMult: phantomLv > 0 ? 0.85 : 1,
    dashShimmerDurationSec: phantomLv > 0 ? 0.6 : 0,

    aegisShieldRatio: AEGIS_SHIELD_BY_LEVEL[aegisLv],
    aegisRegenIntervalSec: aegisLv > 0 ? 12 : 0,

    pickupRadiusMult: PICKUP_RADIUS_MULT_BY_LEVEL[magnetLv],
    xpGainMult: XP_GAIN_MULT_BY_LEVEL[magnetLv],

    higherCpBonusDamageRatio: HUNTER_BONUS_BY_LEVEL[hunterLv],

    mostWantedBonusDamageRatio: hasKingSlayer ? 0.35 : 0,
    kingSlayerSlowRatio: hasKingSlayer ? 0.45 : 0,
    overdriveChargeMult: isMostWanted ? 1.15 : 1,
    mostWantedOutOfCombatSpeedBonus: isMostWanted ? 0.1 : 0,
  };
}
