import type { AnimalId, BotDifficulty } from '../../../engine/types.ts';

export type RoyaleWeaponId =
  | 'frostblade'
  | 'titan_shovel'
  | 'twin_claws'
  | 'frost_spear';

export type RoyaleSkillId =
  | 'weapon_skill1_up'
  | 'weapon_skill2_up'
  | 'weapon_tempo'
  | 'weapon_resonance'
  | 'passive_frost'
  | 'passive_volt'
  | 'passive_blaze'
  | 'passive_vamp'
  | 'passive_phantom'
  | 'passive_aegis'
  | 'passive_magnet'
  | 'passive_hunter';

export type RoyaleSkillCategory = 'weapon_augment' | 'passive';

export type RoyaleComboId =
  | 'stormblade'
  | 'magma_quake'
  | 'glacial_flurry'
  | 'thunder_lance'
  | 'phantom_bomb'
  | 'immortal_fury'
  | 'mist_assassin'
  | 'king_slayer';

export type RoyaleDifficulty = BotDifficulty;

export type RoyalePhase = 'lobby' | 'countdown' | 'fighting' | 'matchOver';

export type RoyaleZoneId =
  | 'pine_woods'
  | 'ice_ruins'
  | 'slip_lake'
  | 'crystal_mine'
  | 'core_arena';

export type RoyaleStormPhase =
  | 'early_farm'
  | 'first_shrink'
  | 'most_wanted'
  | 'endgame'
  | 'sudden_death';

export interface RoyaleWeaponBasicSpec {
  name: string;
  description: string;
  damage: number;
  comboDamages?: readonly [number, number, number];
  cooldownSec: number;
  range: number;
  arcRad?: number;
  lineHalfWidth?: number;
  knockback?: number;
  projectileSpeed?: number;
  aoeRadius?: number;
}

export interface RoyaleWeaponSkillSpec {
  name: string;
  description: string;
  cooldownSec: number;
  damage: number;
  range: number;
  radius?: number;
  arcRad?: number;
  durationSec?: number;
  tickCount?: number;
  tickDamage?: number;
  hitCount?: number;
  stepDistance?: number;
  dashDistance?: number;
  critBonusRatio?: number;
  slowRatio?: number;
  slowDurationSec?: number;
  stunDurationSec?: number;
  knockback?: number;
  boltCount?: number;
  piercing?: boolean;
  ignoresWalls?: boolean;
  projectileSpeed?: number;
  pullStrength?: number;
}

export interface RoyaleWeaponSpec {
  id: RoyaleWeaponId;
  name: string;
  role: string;
  description: string;
  accentColor: string;
  basic: RoyaleWeaponBasicSpec;
  skill1: RoyaleWeaponSkillSpec;
  skill2: RoyaleWeaponSkillSpec;
}

export interface RoyaleSkillSpec {
  id: RoyaleSkillId;
  category: RoyaleSkillCategory;
  name: string;
  icon: string;
  description: string;
  maxLevel: number;
}

export interface RoyaleComboSpec {
  id: RoyaleComboId;
  name: string;
  icon: string;
  description: string;
  overdriveName: string;
  overdriveDescription: string;
  weaponId?: RoyaleWeaponId;
  requiredSkills: readonly [RoyaleSkillId, RoyaleSkillId];
  bonusCp: number;
  accentColor: string;
}

export interface RoyaleZoneSpec {
  id: RoyaleZoneId;
  name: string;
  centerX: number;
  centerY: number;
  radius: number;
  groundColor: string;
  accentColor: string;
}

export interface RoyaleObstacle {
  id: string;
  kind: 'wall' | 'pillar' | 'tree' | 'rock';
  x: number;
  y: number;
  w: number;
  h: number;
  wallHeight: number;
  zoneId: RoyaleZoneId;
  blocksProjectiles: boolean;
}

export interface RoyaleBush {
  id: string;
  x: number;
  y: number;
  radius: number;
  zoneId: RoyaleZoneId;
}

export interface RoyaleHealingShrine {
  id: string;
  x: number;
  y: number;
  radius: number;
  healPerSecRatio: number;
  cooldownSec: number;
}

export interface RoyaleStormState {
  phase: RoyaleStormPhase;
  phaseLabel: string;
  centerX: number;
  centerY: number;
  safeRadius: number;
  damagePerSec: number;
  nextShrinkInSec: number;
}

export interface RoyaleInput {
  moveX: number;
  moveY: number;
  aimAngle: number;
  basicAttack: boolean;
  skill1: boolean;
  skill2: boolean;
  dash: boolean;
  overdrive: boolean;
  pickSkillId?: RoyaleSkillId | null;
  seq?: number;
}

export interface RoyaleSkillOffer {
  skillId: RoyaleSkillId;
  currentLevel: number;
  nextLevel: number;
  completesComboId: RoyaleComboId | null;
}

export interface RoyaleFighterCooldowns {
  basic: number;
  skill1: number;
  skill2: number;
  dash: number;
  overdrive: number;
}

export interface RoyaleFighterEntity {
  id: string;
  name: string;
  animal: AnimalId;
  weaponId: RoyaleWeaponId;
  isBot: boolean;
  difficulty?: RoyaleDifficulty;
  botTakeover?: boolean;
  lastHumanInputAt?: number;

  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  aimAngle: number;
  alive: boolean;
  eliminatedAt: number | null;
  placement: number | null;

  hp: number;
  maxHp: number;
  shield: number;
  maxShield: number;
  lastDamagedAt: number;

  level: number;
  xp: number;
  totalXp: number;
  kills: number;
  damageDealt: number;
  cp: number;
  peakCp: number;

  skills: Partial<Record<RoyaleSkillId, number>>;
  combos: RoyaleComboId[];
  pendingOffers: RoyaleSkillOffer[];
  queuedLevelUps: number;
  offerExpiresAt: number | null;
  overdriveEnergy: number;

  isMostWanted: boolean;
  inBush: boolean;
  revealedUntil: number;

  cooldowns: RoyaleFighterCooldowns;
  basicHitStep: number;
  lastBasicAt: number;

  frozenUntil: number;
  frostStacks: number;
  frostStackExpiresAt: number;
  stunnedUntil: number;
  slowUntil: number;
  slowRatio: number;
  burnUntil: number;
  burnDps: number;
  burnOwnerId: string | null;
  speedBoostUntil: number;
  speedBoostRatio: number;
  silenceDashUntil: number;
  invulnUntil: number;
  stealthShimmerUntil: number;
  vampRageUntil: number;
  lastAegisTickAt: number;

  weaponSwingTimer: number;
  spinTimer: number;
  dashTimer: number;
  dashVx: number;
  dashVy: number;
  hitFlashTimer: number;
  walkPhase: number;
}

export type RoyaleProjectileKind =
  | 'bolt'
  | 'fan_bolt'
  | 'rail_bolt'
  | 'snowball'
  | 'energy_orb'
  | 'ice_shard'
  | 'homing_mark';

export interface RoyaleProjectile {
  id: string;
  ownerId: string;
  kind: RoyaleProjectileKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  aoeRadius: number;
  rangeRemaining: number;
  piercing: boolean;
  ignoresWalls: boolean;
  pullRadius?: number;
  pullStrength?: number;
  targetId?: string;
  hitIds: string[];
  color: string;
  isCombo?: boolean;
}

export type RoyaleXpOrbKind = 'small' | 'medium' | 'crystal' | 'soul';

export interface RoyaleXpOrb {
  id: string;
  kind: RoyaleXpOrbKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  xp: number;
  healRatio?: number;
  radius: number;
  createdAt: number;
}

export interface RoyaleChest {
  id: string;
  tier: 'medium' | 'golden';
  x: number;
  y: number;
  radius: number;
  hp: number;
  maxHp: number;
  xpBurst: number;
  healRatio: number;
  opened: boolean;
  spawnAtSec: number;
  active: boolean;
}

export type RoyaleZoneHazardKind =
  | 'frost_zone'
  | 'magma_fissure'
  | 'storm_vortex'
  | 'cryo_detonation';

export interface RoyaleZoneHazard {
  id: string;
  ownerId: string;
  kind: RoyaleZoneHazardKind;
  x: number;
  y: number;
  radius: number;
  remainingSec: number;
  durationSec: number;
  tickTimer: number;
  dps: number;
  burstDamage?: number;
  slowRatio?: number;
  silencesDash?: boolean;
  isCombo?: boolean;
}

export interface RoyaleDecoy {
  id: string;
  ownerId: string;
  animal: AnimalId;
  x: number;
  y: number;
  radius: number;
  remainingSec: number;
  damage: number;
  stunSec: number;
  detonationRadius: number;
}

export type RoyaleVisualFxKind =
  | 'slash'
  | 'spin_ring'
  | 'slam'
  | 'lightning_arc'
  | 'hit_spark'
  | 'explosion'
  | 'heal_ring'
  | 'level_up'
  | 'combo_unlock'
  | 'floating_text'
  | 'shield_break'
  | 'dash_ghost';

export interface RoyaleVisualFx {
  id: string;
  kind: RoyaleVisualFxKind;
  x: number;
  y: number;
  tx?: number;
  ty?: number;
  radius: number;
  angle?: number;
  remainingSec: number;
  durationSec: number;
  color: string;
  text?: string;
}

export interface RoyaleKillFeedEntry {
  id: string;
  killerId: string | null;
  killerName: string;
  killerAnimal: AnimalId | null;
  victimId: string;
  victimName: string;
  victimAnimal: AnimalId;
  wasMostWanted: boolean;
  cause: 'weapon' | 'storm' | 'burn' | 'combo';
  timestampSec: number;
}

export interface RoyaleAlertBanner {
  text: string;
  tone: 'warning' | 'danger' | 'combo' | 'info';
  expiresAt: number;
}

export interface RoyaleFighterConfig {
  id: string;
  name: string;
  animal: AnimalId;
  weaponId: RoyaleWeaponId;
  isBot: boolean;
  difficulty?: RoyaleDifficulty;
}

export interface RoyaleWorldOptions {
  seed?: number;
  difficulty?: RoyaleDifficulty;
}

export interface RoyaleWorldState {
  phase: RoyalePhase;
  tick: number;
  elapsedSec: number;
  countdownSec: number;
  fighters: RoyaleFighterEntity[];
  projectiles: RoyaleProjectile[];
  xpOrbs: RoyaleXpOrb[];
  chests: RoyaleChest[];
  hazards: RoyaleZoneHazard[];
  decoys: RoyaleDecoy[];
  fx: RoyaleVisualFx[];
  killFeed: RoyaleKillFeedEntry[];
  storm: RoyaleStormState;
  mostWantedId: string | null;
  mostWantedWarned: boolean;
  mostWantedRevealed: boolean;
  shrineCooldownLeftSec: number;
  winnerId: string | null;
  alertBanner: RoyaleAlertBanner | null;
  nextEntitySeq: number;
  rngState: number;
}

export interface RoyaleHudLeaderboardEntry {
  id: string;
  name: string;
  animal: AnimalId;
  weaponId: RoyaleWeaponId;
  cp: number;
  kills: number;
  level: number;
  isMostWanted: boolean;
  alive: boolean;
}

export interface RoyaleHudSnapshot {
  phase: RoyalePhase;
  elapsedSec: number;
  aliveCount: number;
  totalFighters: number;
  storm: RoyaleStormState;
  mostWantedId: string | null;
  mostWantedPosition: { x: number; y: number } | null;
  mostWantedWarningSecLeft: number | null;
  alertBanner: Omit<RoyaleAlertBanner, 'expiresAt'> | null;
  topCp: RoyaleHudLeaderboardEntry[];
  killFeed: RoyaleKillFeedEntry[];
  localFighter: RoyaleFighterEntity | null;
}

export interface RoyaleFighterSummary {
  id: string;
  name: string;
  animal: AnimalId;
  weaponId: RoyaleWeaponId;
  isBot: boolean;
  placement: number;
  kills: number;
  level: number;
  cp: number;
  peakCp: number;
  damageDealt: number;
  combos: RoyaleComboId[];
  alive: boolean;
}

export interface RoyaleMatchResult {
  winnerId: string | null;
  durationSec: number;
  rankings: RoyaleFighterSummary[];
}
