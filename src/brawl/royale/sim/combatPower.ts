import type { RoyaleFighterEntity } from './types.ts';

export const MOST_WANTED_START_SEC = 90;
export const MOST_WANTED_WARN_SEC = 80;
export const MOST_WANTED_TRANSFER_MARGIN = 50;

export type CombatPowerFighterInput = Pick<
  RoyaleFighterEntity,
  'level' | 'skills' | 'combos' | 'kills'
>;

export type MostWantedFighterInput = Pick<
  RoyaleFighterEntity,
  'id' | 'alive' | 'level' | 'skills' | 'combos' | 'kills' | 'totalXp'
>;

export interface MostWantedEvaluation {
  mostWantedId: string | null;
  warningSecLeft: number | null;
  changed: boolean;
}

export function computeCombatPower(fighter: CombatPowerFighterInput): number {
  let sumSkillLevels = 0;
  for (const level of Object.values(fighter.skills)) {
    sumSkillLevels += level ?? 0;
  }

  return (
    fighter.level * 120 +
    sumSkillLevels * 85 +
    fighter.combos.length * 350 +
    fighter.kills * 150
  );
}

export function evaluateMostWanted(
  fighters: readonly MostWantedFighterInput[],
  elapsedSec: number,
  currentMostWantedId: string | null,
): MostWantedEvaluation {
  if (elapsedSec < MOST_WANTED_START_SEC) {
    const warningSecLeft =
      elapsedSec >= MOST_WANTED_WARN_SEC
        ? Math.ceil(MOST_WANTED_START_SEC - elapsedSec)
        : null;
    return {
      mostWantedId: null,
      warningSecLeft,
      changed: currentMostWantedId !== null,
    };
  }

  const aliveScored = fighters
    .filter((f) => f.alive)
    .map((f) => ({
      fighter: f,
      cp: computeCombatPower(f),
    }));

  if (aliveScored.length === 0) {
    return {
      mostWantedId: null,
      warningSecLeft: null,
      changed: currentMostWantedId !== null,
    };
  }

  aliveScored.sort((a, b) => {
    if (b.cp !== a.cp) return b.cp - a.cp;
    if (b.fighter.kills !== a.fighter.kills) {
      return b.fighter.kills - a.fighter.kills;
    }
    if (b.fighter.totalXp !== a.fighter.totalXp) {
      return b.fighter.totalXp - a.fighter.totalXp;
    }
    return a.fighter.id.localeCompare(b.fighter.id);
  });

  const top = aliveScored[0];
  const currentEntry = currentMostWantedId
    ? aliveScored.find((entry) => entry.fighter.id === currentMostWantedId) ??
      null
    : null;

  let nextId: string;
  if (!currentEntry) {
    nextId = top.fighter.id;
  } else if (
    top.fighter.id !== currentEntry.fighter.id &&
    top.cp - currentEntry.cp >= MOST_WANTED_TRANSFER_MARGIN
  ) {
    nextId = top.fighter.id;
  } else {
    nextId = currentEntry.fighter.id;
  }

  return {
    mostWantedId: nextId,
    warningSecLeft: null,
    changed: nextId !== currentMostWantedId,
  };
}
