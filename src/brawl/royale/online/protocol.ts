import type { AnimalId } from '../../../engine/types.ts';
import {
  ROYALE_COMBO_IDS,
  ROYALE_FIGHTER_RADIUS,
  ROYALE_SKILL_IDS,
  ROYALE_WEAPON_IDS,
} from '../sim/catalog.ts';
import type {
  RoyaleAlertBanner,
  RoyaleChest,
  RoyaleComboId,
  RoyaleDecoy,
  RoyaleDifficulty,
  RoyaleFighterConfig,
  RoyaleFighterEntity,
  RoyaleInput,
  RoyaleKillFeedEntry,
  RoyaleMatchResult,
  RoyalePhase,
  RoyaleProjectile,
  RoyaleProjectileKind,
  RoyaleSkillId,
  RoyaleSkillOffer,
  RoyaleStormPhase,
  RoyaleVisualFx,
  RoyaleVisualFxKind,
  RoyaleWeaponId,
  RoyaleWorldState,
  RoyaleXpOrb,
  RoyaleXpOrbKind,
  RoyaleZoneHazard,
  RoyaleZoneHazardKind,
} from '../sim/types.ts';

// ── Supabase Free-Tier Network Budget Constants ──────────────────────────
export const ROYALE_PROTOCOL_VERSION = 1;
export const ROYALE_MAX_HUMANS = 4;
export const ROYALE_TARGET_FIGHTERS = 10;
export const ROYALE_SNAPSHOT_INTERVAL_MS = 100; // 10 Hz
export const ROYALE_INPUT_INTERVAL_MS = 125; // 8 Hz event-driven cap
export const ROYALE_INPUT_HEARTBEAT_MS = 500; // 2 Hz idle heartbeat
export const ROYALE_INTERPOLATION_DELAY_MS = 120;
export const ROYALE_DISCONNECT_BOT_MS = 5000;

export const ROYALE_MAX_SNAPSHOT_PROJECTILES = 48;
export const ROYALE_MAX_SNAPSHOT_ORBS = 80;
export const ROYALE_MAX_SNAPSHOT_FX = 24;
export const ROYALE_MAX_SNAPSHOT_CHESTS = 10;
export const ROYALE_MAX_SNAPSHOT_HAZARDS = 16;
export const ROYALE_MAX_SNAPSHOT_DECOYS = 8;

// ── Compact Index Lookup Tables ──────────────────────────────────────────
const ANIMAL_IDS: readonly AnimalId[] = [
  'dog',
  'cat',
  'duck',
  'shark',
  'dino',
  'panda',
  'chicken',
  'bunny',
];

const BOT_NAMES_BY_ANIMAL: Record<AnimalId, string> = {
  dog: 'Bot Cún Băng',
  cat: 'Bot Mèo Xoáy',
  duck: 'Bot Vịt Bão',
  shark: 'Bot Cá Mập',
  dino: 'Bot Khủng Long',
  panda: 'Bot Gấu Trúc',
  chicken: 'Bot Gà Chiến',
  bunny: 'Bot Thỏ Tia',
};

const PHASE_IDS: readonly RoyalePhase[] = [
  'lobby',
  'countdown',
  'fighting',
  'matchOver',
];

const STORM_PHASE_IDS: readonly RoyaleStormPhase[] = [
  'early_farm',
  'first_shrink',
  'most_wanted',
  'endgame',
  'sudden_death',
];

const STORM_PHASE_LABELS: Record<RoyaleStormPhase, string> = {
  early_farm: 'Giai Đoạn Farm Sớm',
  first_shrink: 'Bão Tuyết Thu Hẹp',
  most_wanted: 'Truy Nã Kẻ Mạnh Nhất',
  endgame: 'Giao Tranh Cuối',
  sudden_death: 'Tử Chiến Đỉnh Điểm',
};

const PROJECTILE_KINDS: readonly RoyaleProjectileKind[] = [
  'bolt',
  'fan_bolt',
  'rail_bolt',
  'snowball',
  'energy_orb',
  'ice_shard',
  'homing_mark',
];

const PROJECTILE_COLORS: Record<RoyaleProjectileKind, string> = {
  bolt: '#A78BFA',
  fan_bolt: '#C4B5FD',
  rail_bolt: '#38BDF8',
  snowball: '#22D3EE',
  energy_orb: '#818CF8',
  ice_shard: '#60A5FA',
  homing_mark: '#FACC15',
};

const XP_ORB_KINDS: readonly RoyaleXpOrbKind[] = [
  'small',
  'medium',
  'crystal',
  'soul',
];

const XP_ORB_RADIUS: Record<RoyaleXpOrbKind, number> = {
  small: 7,
  medium: 10,
  crystal: 14,
  soul: 11,
};

const XP_ORB_PRIORITY: Record<RoyaleXpOrbKind, number> = {
  soul: 4,
  crystal: 3,
  medium: 2,
  small: 1,
};

const HAZARD_KINDS: readonly RoyaleZoneHazardKind[] = [
  'frost_zone',
  'magma_fissure',
  'storm_vortex',
  'cryo_detonation',
];

const FX_KINDS: readonly RoyaleVisualFxKind[] = [
  'slash',
  'spin_ring',
  'slam',
  'lightning_arc',
  'hit_spark',
  'explosion',
  'heal_ring',
  'level_up',
  'combo_unlock',
  'floating_text',
  'shield_break',
  'dash_ghost',
];

const FX_DEFAULT_COLORS: Record<RoyaleVisualFxKind, string> = {
  slash: '#38BDF8',
  spin_ring: '#38BDF8',
  slam: '#F59E0B',
  lightning_arc: '#38BDF8',
  hit_spark: '#FDE047',
  explosion: '#F97316',
  heal_ring: '#4ADE80',
  level_up: '#FACC15',
  combo_unlock: '#E879F9',
  floating_text: '#FFFFFF',
  shield_break: '#60A5FA',
  dash_ghost: '#C084FC',
};

const ALERT_TONES: readonly RoyaleAlertBanner['tone'][] = [
  'warning',
  'danger',
  'combo',
  'info',
];

const KILL_CAUSES: readonly RoyaleKillFeedEntry['cause'][] = [
  'weapon',
  'storm',
  'burn',
  'combo',
];

// Fighter status bitmask bits
export const FIGHTER_FLAG_ALIVE = 1 << 0;
export const FIGHTER_FLAG_IN_BUSH = 1 << 1;
export const FIGHTER_FLAG_MOST_WANTED = 1 << 2;
export const FIGHTER_FLAG_SHIELDED = 1 << 3;
export const FIGHTER_FLAG_STUNNED = 1 << 4;
export const FIGHTER_FLAG_FROZEN = 1 << 5;
export const FIGHTER_FLAG_BURNING = 1 << 6;
export const FIGHTER_FLAG_SLOWED = 1 << 7;
export const FIGHTER_FLAG_SPINNING = 1 << 8;
export const FIGHTER_FLAG_DASHING = 1 << 9;
export const FIGHTER_FLAG_REVEALED = 1 << 10;
export const FIGHTER_FLAG_HIT_FLASH = 1 << 11;
export const FIGHTER_FLAG_WEAPON_SWING = 1 << 12;
export const FIGHTER_FLAG_STEALTH_SHIMMER = 1 << 13;
export const FIGHTER_FLAG_BOT_TAKEOVER = 1 << 14;

// ── Wire Payload & View Interfaces ───────────────────────────────────────
export interface RoyaleFighterMeta {
  name: string;
  animal: AnimalId;
  weaponId: RoyaleWeaponId;
  isBot: boolean;
}

export interface RoyaleClientFighter extends RoyaleFighterEntity {
  shielded: boolean;
  stunned: boolean;
  frozen: boolean;
  burning: boolean;
  slowed: boolean;
  spinning: boolean;
  dashing: boolean;
  revealed: boolean;
  hitFlash: boolean;
  weaponSwing: boolean;
  stealthShimmer: boolean;
}

export interface RoyaleClientViewState extends Omit<RoyaleWorldState, 'fighters'> {
  fighters: RoyaleClientFighter[];
}

export type RoyalePackedFighterBase = [
  id: string,
  x: number,
  y: number,
  vx: number,
  vy: number,
  aimCentiRad: number,
  hp: number,
  maxHp: number,
  shield: number,
  maxShield: number,
  level: number,
  xp: number,
  kills: number,
  cp: number,
  overdriveEnergy: number,
  waBot: number,
  flags: number,
  combosMask: number,
  skillsBits: number,
  cdsPacked: number,
];

export type RoyalePackedFighter =
  | RoyalePackedFighterBase
  | [...RoyalePackedFighterBase, offersFlat: number[]];

export type RoyalePackedStorm = [
  centerX: number,
  centerY: number,
  safeRadius: number,
  damagePerSec: number,
  phaseIdx: number,
  nextShrinkTenths: number,
];

export type RoyalePackedChest = [
  meta: number, // tierBit (1) | activeBit (2) | openedBit (4)
  x: number,
  y: number,
  hp: number,
  maxHp: number,
];

export type RoyalePackedHazard = [
  ownerIdx: number,
  kindCombo: number, // kindIdx | (isCombo ? 8 : 0) | (silencesDash ? 16 : 0)
  x: number,
  y: number,
  radius: number,
  remTenths: number,
  durTenths: number,
];

export type RoyalePackedDecoy = [
  ownerIdx: number,
  animalIdx: number,
  x: number,
  y: number,
  radius: number,
  remTenths: number,
];

export type RoyalePackedFx = [
  kindIdx: number,
  x: number,
  y: number,
  radius: number,
  remTenths: number,
  durTenths: number,
  tx?: number,
  ty?: number,
  angleCentiRad?: number,
];

export type RoyalePackedKillFeed = [
  killerIdx: number,
  victimIdx: number,
  meta: number, // causeIdx (0..3) | (wasMostWanted ? 8 : 0)
  timestampTenths: number,
];

export interface RoyalePackedSnapshot {
  v: number;
  t: number; // tick
  e: number; // elapsedSec * 10 (rounded int)
  ph: number; // phase index
  cd?: number; // countdownSec * 10
  s: RoyalePackedStorm;
  mw: number; // mostWanted fighter index or -1
  wn?: number; // winner fighter index
  sc?: number; // shrineCooldownLeftSec * 10
  f: RoyalePackedFighter[];
  /** Flat stride-6 array: [idOrNum, packedMeta, x, y, vx, vy, ...] */
  p: (number | string)[];
  /** Flat stride-3 array: [x, y, (xp << 2) | kindIdx, ...] */
  o: number[];
  ch?: RoyalePackedChest[];
  hz?: RoyalePackedHazard[];
  dc?: RoyalePackedDecoy[];
  fx?: RoyalePackedFx[];
  kf?: RoyalePackedKillFeed[];
  bn?: [toneIdx: number, text: string];
}

// ── Lobby & Sync Payload Types ───────────────────────────────────────────
export interface RoyaleRoomMember {
  peerId: string;
  name: string;
  animal: AnimalId;
  weaponId: RoyaleWeaponId;
  ready: boolean;
  joinedAt: number;
  isHost?: boolean;
}

export interface RoyaleRoomSettings {
  fillWithBots: boolean;
  targetFighters: number;
  difficulty: RoyaleDifficulty;
}

export const DEFAULT_ROYALE_ROOM_SETTINGS: RoyaleRoomSettings = {
  fillWithBots: true,
  targetFighters: ROYALE_TARGET_FIGHTERS,
  difficulty: 'medium',
};

export interface RoyaleRoomConfigPayload {
  settings: RoyaleRoomSettings;
}

export interface RoyaleMatchSyncPayload {
  matchNonce: number;
  hostPeerId: string;
  phase: RoyalePhase;
  seed: number;
  roster: RoyaleFighterConfig[];
  settings: RoyaleRoomSettings;
  result?: RoyaleMatchResult | null;
}

export interface RoyaleInputPayload {
  matchNonce: number;
  peerId: string;
  seq: number;
  input: RoyaleInput;
}

export interface RoyalePickSkillPayload {
  matchNonce: number;
  peerId: string;
  skillId: RoyaleSkillId;
  seq?: number;
}

// ── Internal Encoding Helpers ────────────────────────────────────────────
const VALID_SKILL_ID_SET = new Set<string>(ROYALE_SKILL_IDS);
const VALID_PHASE_SET = new Set<string>(PHASE_IDS);
const VALID_DIFFICULTY_SET = new Set<string>(['easy', 'medium', 'hard']);

function isPlainObject(raw: unknown): raw is Record<string, unknown> {
  return typeof raw === 'object' && raw !== null && !Array.isArray(raw);
}

function isFiniteNum(raw: unknown): raw is number {
  return typeof raw === 'number' && Number.isFinite(raw);
}

function clampFloat(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

function safeIndex<T>(list: readonly T[], value: T, fallback = 0): number {
  const idx = list.indexOf(value);
  return idx >= 0 ? idx : fallback;
}

function packSkillsBits(skills: Partial<Record<RoyaleSkillId, number>>): number {
  let bits = 0;
  for (let i = 0; i < ROYALE_SKILL_IDS.length; i++) {
    const lv = clampInt(skills[ROYALE_SKILL_IDS[i]] ?? 0, 0, 3);
    bits |= (lv & 3) << (i * 2);
  }
  return bits;
}

function unpackSkillsBits(bits: number): Partial<Record<RoyaleSkillId, number>> {
  const skills: Partial<Record<RoyaleSkillId, number>> = {};
  const safeBits = Number.isFinite(bits) ? bits | 0 : 0;
  for (let i = 0; i < ROYALE_SKILL_IDS.length; i++) {
    const lv = (safeBits >>> (i * 2)) & 3;
    if (lv > 0) {
      skills[ROYALE_SKILL_IDS[i]] = lv;
    }
  }
  return skills;
}

function packCombosMask(combos: readonly RoyaleComboId[]): number {
  let mask = 0;
  for (const id of combos) {
    const idx = ROYALE_COMBO_IDS.indexOf(id);
    if (idx >= 0) mask |= 1 << idx;
  }
  return mask;
}

function unpackCombosMask(mask: number): RoyaleComboId[] {
  const combos: RoyaleComboId[] = [];
  const safeMask = Number.isFinite(mask) ? mask | 0 : 0;
  for (let i = 0; i < ROYALE_COMBO_IDS.length; i++) {
    if ((safeMask & (1 << i)) !== 0) {
      combos.push(ROYALE_COMBO_IDS[i]);
    }
  }
  return combos;
}

function packCooldowns(cd: RoyaleFighterEntity['cooldowns']): number {
  const b = clampInt(cd.basic * 10, 0, 255);
  const s1 = clampInt(cd.skill1 * 10, 0, 255);
  const s2 = clampInt(cd.skill2 * 10, 0, 255);
  const d = clampInt(cd.dash * 10, 0, 255);
  return b + s1 * 256 + s2 * 65536 + d * 16777216;
}

function unpackCooldowns(packed: number): RoyaleFighterEntity['cooldowns'] {
  const safe = Number.isFinite(packed) && packed > 0 ? Math.floor(packed) : 0;
  return {
    basic: (safe % 256) / 10,
    skill1: (Math.floor(safe / 256) % 256) / 10,
    skill2: (Math.floor(safe / 65536) % 256) / 10,
    dash: (Math.floor(safe / 16777216) % 256) / 10,
    overdrive: 0,
  };
}

function encodeProjectileId(id: string): number | string {
  if (id.startsWith('proj_')) {
    const numStr = id.slice(5);
    if (/^\d+$/.test(numStr)) {
      const n = Number(numStr);
      if (Number.isSafeInteger(n)) return n;
    }
  }
  return id;
}

function decodeProjectileId(raw: number | string): string {
  return typeof raw === 'number' ? `proj_${raw}` : raw;
}

function shortestAngleDiff(a: number, b: number): number {
  let diff = (b - a) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

// ── Snapshot Packing & Unpacking ─────────────────────────────────────────
export function packRoyaleSnapshot(
  world: RoyaleWorldState,
  tick: number,
): RoyalePackedSnapshot {
  const fighterIndexById = new Map<string, number>();
  world.fighters.forEach((f, idx) => fighterIndexById.set(f.id, idx));

  const elapsed = world.elapsedSec;
  const packedFighters: RoyalePackedFighter[] = world.fighters.map((f) => {
    const weaponIdx = safeIndex(ROYALE_WEAPON_IDS, f.weaponId, 0);
    const animalIdx = safeIndex(ANIMAL_IDS, f.animal, 0);
    const waBot = (weaponIdx & 3) | ((animalIdx & 7) << 2) | (f.isBot ? 32 : 0);

    let flags = 0;
    if (f.alive) flags |= FIGHTER_FLAG_ALIVE;
    if (f.inBush) flags |= FIGHTER_FLAG_IN_BUSH;
    if (f.isMostWanted) flags |= FIGHTER_FLAG_MOST_WANTED;
    if (f.shield > 0) flags |= FIGHTER_FLAG_SHIELDED;
    if (f.stunnedUntil > elapsed) flags |= FIGHTER_FLAG_STUNNED;
    if (f.frozenUntil > elapsed) flags |= FIGHTER_FLAG_FROZEN;
    if (f.burnUntil > elapsed) flags |= FIGHTER_FLAG_BURNING;
    if (f.slowUntil > elapsed) flags |= FIGHTER_FLAG_SLOWED;
    if (f.spinTimer > 0) flags |= FIGHTER_FLAG_SPINNING;
    if (f.dashTimer > 0) flags |= FIGHTER_FLAG_DASHING;
    if (f.revealedUntil > elapsed) flags |= FIGHTER_FLAG_REVEALED;
    if (f.hitFlashTimer > 0) flags |= FIGHTER_FLAG_HIT_FLASH;
    if (f.weaponSwingTimer > 0) flags |= FIGHTER_FLAG_WEAPON_SWING;
    if (f.stealthShimmerUntil > elapsed) flags |= FIGHTER_FLAG_STEALTH_SHIMMER;
    if (f.botTakeover) flags |= FIGHTER_FLAG_BOT_TAKEOVER;

    const base: RoyalePackedFighterBase = [
      f.id,
      Math.round(f.x),
      Math.round(f.y),
      Math.round(f.vx),
      Math.round(f.vy),
      Math.round(f.aimAngle * 100),
      Math.round(f.hp),
      Math.round(f.maxHp),
      Math.round(f.shield),
      Math.round(f.maxShield),
      Math.round(f.level),
      Math.round(f.xp),
      Math.round(f.kills),
      Math.round(f.cp),
      clampInt(f.overdriveEnergy, 0, 100),
      waBot,
      flags,
      packCombosMask(f.combos),
      packSkillsBits(f.skills),
      packCooldowns(f.cooldowns),
    ];

    if (f.pendingOffers.length > 0) {
      const expiresInTenths =
        f.offerExpiresAt !== null
          ? clampInt((f.offerExpiresAt - elapsed) * 10, 0, 600)
          : 100;
      const offersFlat: number[] = [expiresInTenths];
      for (const offer of f.pendingOffers.slice(0, 3)) {
        offersFlat.push(
          safeIndex(ROYALE_SKILL_IDS, offer.skillId, 0),
          clampInt(offer.currentLevel, 0, 3),
          clampInt(offer.nextLevel, 1, 3),
          offer.completesComboId
            ? ROYALE_COMBO_IDS.indexOf(offer.completesComboId)
            : -1,
        );
      }
      return [...base, offersFlat];
    }

    return base;
  });

  // Pack projectiles (capped at ROYALE_MAX_SNAPSHOT_PROJECTILES, flat stride-6)
  const projectiles = world.projectiles.slice(0, ROYALE_MAX_SNAPSHOT_PROJECTILES);
  const packedProjectiles: (number | string)[] = [];
  for (const proj of projectiles) {
    const kindIdx = safeIndex(PROJECTILE_KINDS, proj.kind, 0);
    const ownerIdx = fighterIndexById.get(proj.ownerId) ?? 15;
    const radiusInt = clampInt(proj.radius, 1, 255);
    const meta =
      (kindIdx & 7) |
      (proj.isCombo ? 8 : 0) |
      ((ownerIdx & 15) << 4) |
      (radiusInt << 8);
    packedProjectiles.push(
      encodeProjectileId(proj.id),
      meta,
      Math.round(proj.x),
      Math.round(proj.y),
      Math.round(proj.vx),
      Math.round(proj.vy),
    );
  }

  // Pack XP orbs (capped at ROYALE_MAX_SNAPSHOT_ORBS, prioritizing high-value orbs)
  let orbsToPack = world.xpOrbs;
  if (orbsToPack.length > ROYALE_MAX_SNAPSHOT_ORBS) {
    orbsToPack = [...orbsToPack]
      .sort((a, b) => {
        const prioDiff = XP_ORB_PRIORITY[b.kind] - XP_ORB_PRIORITY[a.kind];
        if (prioDiff !== 0) return prioDiff;
        return b.xp - a.xp;
      })
      .slice(0, ROYALE_MAX_SNAPSHOT_ORBS);
  }
  const packedOrbs: number[] = [];
  for (const orb of orbsToPack) {
    const kindIdx = safeIndex(XP_ORB_KINDS, orb.kind, 0);
    const xpVal = clampInt(orb.xp, 0, 4095);
    packedOrbs.push(
      Math.round(orb.x),
      Math.round(orb.y),
      (xpVal << 2) | (kindIdx & 3),
    );
  }

  const snapshot: RoyalePackedSnapshot = {
    v: ROYALE_PROTOCOL_VERSION,
    t: Math.round(tick),
    e: Math.round(world.elapsedSec * 10),
    ph: safeIndex(PHASE_IDS, world.phase, 0),
    s: [
      Math.round(world.storm.centerX),
      Math.round(world.storm.centerY),
      Math.round(world.storm.safeRadius),
      Math.round(world.storm.damagePerSec),
      safeIndex(STORM_PHASE_IDS, world.storm.phase, 0),
      Math.round(world.storm.nextShrinkInSec * 10),
    ],
    mw: world.mostWantedId ? (fighterIndexById.get(world.mostWantedId) ?? -1) : -1,
    f: packedFighters,
    p: packedProjectiles,
    o: packedOrbs,
  };

  if (world.countdownSec > 0) {
    snapshot.cd = Math.round(world.countdownSec * 10);
  }
  if (world.winnerId) {
    const wn = fighterIndexById.get(world.winnerId);
    if (wn !== undefined) snapshot.wn = wn;
  }
  if (world.shrineCooldownLeftSec > 0) {
    snapshot.sc = Math.round(world.shrineCooldownLeftSec * 10);
  }

  // Optional chests (only include non-opened chests or active ones, capped)
  const visibleChests = world.chests
    .filter((c) => c.active && !c.opened)
    .slice(0, ROYALE_MAX_SNAPSHOT_CHESTS);
  if (visibleChests.length > 0) {
    snapshot.ch = visibleChests.map((c) => [
      (c.tier === 'golden' ? 1 : 0) | (c.active ? 2 : 0) | (c.opened ? 4 : 0),
      Math.round(c.x),
      Math.round(c.y),
      Math.round(c.hp),
      Math.round(c.maxHp),
    ]);
  }

  // Optional hazards
  if (world.hazards.length > 0) {
    snapshot.hz = world.hazards
      .slice(0, ROYALE_MAX_SNAPSHOT_HAZARDS)
      .map((h) => [
        fighterIndexById.get(h.ownerId) ?? -1,
        (safeIndex(HAZARD_KINDS, h.kind, 0) & 7) |
          (h.isCombo ? 8 : 0) |
          (h.silencesDash ? 16 : 0),
        Math.round(h.x),
        Math.round(h.y),
        Math.round(h.radius),
        Math.round(h.remainingSec * 10),
        Math.round(h.durationSec * 10),
      ]);
  }

  // Optional decoys
  if (world.decoys.length > 0) {
    snapshot.dc = world.decoys
      .slice(0, ROYALE_MAX_SNAPSHOT_DECOYS)
      .map((d) => [
        fighterIndexById.get(d.ownerId) ?? -1,
        safeIndex(ANIMAL_IDS, d.animal, 0),
        Math.round(d.x),
        Math.round(d.y),
        Math.round(d.radius),
        Math.round(d.remainingSec * 10),
      ]);
  }

  // Optional visual FX (take newest up to ROYALE_MAX_SNAPSHOT_FX)
  if (world.fx.length > 0) {
    const fxSlice = world.fx.slice(-ROYALE_MAX_SNAPSHOT_FX);
    snapshot.fx = fxSlice.map((fx) => {
      const tuple: RoyalePackedFx = [
        safeIndex(FX_KINDS, fx.kind, 0),
        Math.round(fx.x),
        Math.round(fx.y),
        Math.round(fx.radius),
        Math.round(fx.remainingSec * 10),
        Math.round(fx.durationSec * 10),
      ];
      if (fx.tx !== undefined && fx.ty !== undefined) {
        tuple.push(Math.round(fx.tx), Math.round(fx.ty));
        if (fx.angle !== undefined) tuple.push(Math.round(fx.angle * 100));
      } else if (fx.angle !== undefined) {
        tuple.push(Math.round(fx.x), Math.round(fx.y), Math.round(fx.angle * 100));
      }
      return tuple;
    });
  }

  // Optional recent kill feed (max 3)
  const recentKills = world.killFeed
    .filter((k) => elapsed - k.timestampSec <= 3.5)
    .slice(0, 3);
  if (recentKills.length > 0) {
    snapshot.kf = recentKills.map((k) => [
      k.killerId ? (fighterIndexById.get(k.killerId) ?? -1) : -1,
      fighterIndexById.get(k.victimId) ?? -1,
      (safeIndex(KILL_CAUSES, k.cause, 0) & 3) | (k.wasMostWanted ? 8 : 0),
      Math.round(k.timestampSec * 10),
    ]);
  }

  // Optional active alert banner
  if (world.alertBanner && elapsed < world.alertBanner.expiresAt) {
    snapshot.bn = [
      safeIndex(ALERT_TONES, world.alertBanner.tone, 3),
      world.alertBanner.text.slice(0, 80),
    ];
  }

  return snapshot;
}

export function isValidPackedSnapshot(
  raw: unknown,
): raw is RoyalePackedSnapshot {
  if (!isPlainObject(raw)) return false;
  if (!isFiniteNum(raw.t) || !isFiniteNum(raw.e)) return false;
  if (raw.ph !== undefined && !isFiniteNum(raw.ph)) return false;
  if (raw.mw !== undefined && !isFiniteNum(raw.mw)) return false;
  if (!Array.isArray(raw.s) || raw.s.length < 5) return false;
  for (let i = 0; i < 5; i++) {
    if (!isFiniteNum(raw.s[i])) return false;
  }
  if (!Array.isArray(raw.f) || !Array.isArray(raw.p) || !Array.isArray(raw.o)) {
    return false;
  }
  if (raw.ch !== undefined && !Array.isArray(raw.ch)) return false;
  if (raw.hz !== undefined && !Array.isArray(raw.hz)) return false;
  if (raw.dc !== undefined && !Array.isArray(raw.dc)) return false;
  if (raw.fx !== undefined && !Array.isArray(raw.fx)) return false;
  if (raw.kf !== undefined && !Array.isArray(raw.kf)) return false;
  if (
    raw.bn !== undefined &&
    (!Array.isArray(raw.bn) ||
      raw.bn.length < 2 ||
      !isFiniteNum(raw.bn[0]) ||
      typeof raw.bn[1] !== 'string')
  ) {
    return false;
  }
  for (const row of raw.f) {
    if (
      Array.isArray(row) &&
      row.length > 20 &&
      row[20] !== undefined &&
      !Array.isArray(row[20])
    ) {
      return false;
    }
  }
  return true;
}

export function sanitizeWireInputPayload(
  raw: unknown,
): RoyaleInputPayload | null {
  if (!isPlainObject(raw)) return null;
  if (!isFiniteNum(raw.matchNonce)) return null;
  if (typeof raw.peerId !== 'string' || raw.peerId.length === 0) return null;
  if (!isFiniteNum(raw.seq) || raw.seq < 0) return null;
  if (!isPlainObject(raw.input)) return null;

  const inp = raw.input;
  if (
    !isFiniteNum(inp.moveX) ||
    !isFiniteNum(inp.moveY) ||
    !isFiniteNum(inp.aimAngle)
  ) {
    return null;
  }

  const pickSkillId =
    typeof inp.pickSkillId === 'string' && VALID_SKILL_ID_SET.has(inp.pickSkillId)
      ? (inp.pickSkillId as RoyaleSkillId)
      : null;

  const sanitizedInput: RoyaleInput = {
    moveX: clampFloat(inp.moveX, -1, 1),
    moveY: clampFloat(inp.moveY, -1, 1),
    aimAngle: clampFloat(inp.aimAngle, -Math.PI, Math.PI),
    basicAttack: inp.basicAttack === true,
    skill1: inp.skill1 === true,
    skill2: inp.skill2 === true,
    dash: inp.dash === true,
    overdrive: inp.overdrive === true,
    pickSkillId,
    ...(isFiniteNum(inp.seq) && inp.seq >= 0 ? { seq: inp.seq } : {}),
  };

  return {
    matchNonce: raw.matchNonce,
    peerId: raw.peerId,
    seq: raw.seq,
    input: sanitizedInput,
  };
}

export function sanitizeWirePickSkillPayload(
  raw: unknown,
): RoyalePickSkillPayload | null {
  if (!isPlainObject(raw)) return null;
  if (!isFiniteNum(raw.matchNonce)) return null;
  if (typeof raw.peerId !== 'string' || raw.peerId.length === 0) return null;
  if (
    typeof raw.skillId !== 'string' ||
    !VALID_SKILL_ID_SET.has(raw.skillId)
  ) {
    return null;
  }
  return {
    matchNonce: raw.matchNonce,
    peerId: raw.peerId,
    skillId: raw.skillId as RoyaleSkillId,
    ...(isFiniteNum(raw.seq) && raw.seq >= 0 ? { seq: raw.seq } : {}),
  };
}

function isValidRoomSettings(raw: unknown): raw is RoyaleRoomSettings {
  if (!isPlainObject(raw)) return false;
  if (typeof raw.fillWithBots !== 'boolean') return false;
  if (!isFiniteNum(raw.targetFighters)) return false;
  if (
    typeof raw.difficulty !== 'string' ||
    !VALID_DIFFICULTY_SET.has(raw.difficulty)
  ) {
    return false;
  }
  return true;
}

export function isValidRoomConfigPayload(
  raw: unknown,
): raw is RoyaleRoomConfigPayload {
  return isPlainObject(raw) && isValidRoomSettings(raw.settings);
}

export function isValidMatchSyncPayload(
  raw: unknown,
): raw is RoyaleMatchSyncPayload {
  if (!isPlainObject(raw)) return false;
  if (!isFiniteNum(raw.matchNonce)) return false;
  if (typeof raw.hostPeerId !== 'string' || raw.hostPeerId.length === 0) {
    return false;
  }
  if (typeof raw.phase !== 'string' || !VALID_PHASE_SET.has(raw.phase)) {
    return false;
  }
  if (!isFiniteNum(raw.seed)) return false;
  if (
    raw.roster !== null &&
    (!Array.isArray(raw.roster) ||
      !raw.roster.every(
        (f) =>
          isPlainObject(f) &&
          typeof f.id === 'string' &&
          typeof f.name === 'string',
      ))
  ) {
    return false;
  }
  if (!isValidRoomSettings(raw.settings)) return false;
  if (
    raw.result !== undefined &&
    raw.result !== null &&
    !isPlainObject(raw.result)
  ) {
    return false;
  }
  return true;
}

export function unpackRoyaleSnapshot(
  payload: RoyalePackedSnapshot,
  fighterMetaById?: Record<string, RoyaleFighterMeta>,
): RoyaleClientViewState {
  const tick = isFiniteNum(payload.t) ? payload.t : 0;
  const elapsedSec = isFiniteNum(payload.e) ? payload.e / 10 : 0;
  const phaseIdx = isFiniteNum(payload.ph) ? payload.ph : -1;
  const phase = PHASE_IDS[phaseIdx] ?? 'fighting';
  const stormArr = Array.isArray(payload.s) ? payload.s : [];
  const stormX = isFiniteNum(stormArr[0]) ? stormArr[0] : 0;
  const stormY = isFiniteNum(stormArr[1]) ? stormArr[1] : 0;
  const stormSafeRadius = isFiniteNum(stormArr[2]) ? stormArr[2] : 0;
  const stormDps = isFiniteNum(stormArr[3]) ? stormArr[3] : 0;
  const stormPhaseIdx = isFiniteNum(stormArr[4]) ? stormArr[4] : 0;
  const stormPhase = STORM_PHASE_IDS[stormPhaseIdx] ?? 'early_farm';
  const stormNextShrinkTenths = isFiniteNum(stormArr[5]) ? stormArr[5] : 0;

  const fighters: RoyaleClientFighter[] = [];
  const rawFighters = Array.isArray(payload.f) ? payload.f : [];
  for (const row of rawFighters) {
    if (!Array.isArray(row) || row.length < 20) continue;
    const id = row[0];
    if (typeof id !== 'string' || id.length === 0) continue;
    let numsValid = true;
    for (let k = 1; k < 20; k++) {
      if (!isFiniteNum(row[k])) {
        numsValid = false;
        break;
      }
    }
    if (!numsValid) continue;

    const [
      ,
      x,
      y,
      vx,
      vy,
      aimCentiRad,
      hp,
      maxHp,
      shield,
      maxShield,
      level,
      xp,
      kills,
      cp,
      overdriveEnergy,
      waBot,
      flags,
      combosMask,
      skillsBits,
      cdsPacked,
    ] = row as RoyalePackedFighterBase;

    const meta = fighterMetaById?.[id];
    const weaponId =
      ROYALE_WEAPON_IDS[waBot & 3] ?? meta?.weaponId ?? 'frostblade';
    const animal =
      ANIMAL_IDS[(waBot >>> 2) & 7] ?? meta?.animal ?? 'dog';
    const isBot = (waBot & 32) !== 0;
    const name = meta?.name ?? id;

    const alive = (flags & FIGHTER_FLAG_ALIVE) !== 0;
    const inBush = (flags & FIGHTER_FLAG_IN_BUSH) !== 0;
    const isMostWanted = (flags & FIGHTER_FLAG_MOST_WANTED) !== 0;
    const shielded = (flags & FIGHTER_FLAG_SHIELDED) !== 0 || shield > 0;
    const stunned = (flags & FIGHTER_FLAG_STUNNED) !== 0;
    const frozen = (flags & FIGHTER_FLAG_FROZEN) !== 0;
    const burning = (flags & FIGHTER_FLAG_BURNING) !== 0;
    const slowed = (flags & FIGHTER_FLAG_SLOWED) !== 0;
    const spinning = (flags & FIGHTER_FLAG_SPINNING) !== 0;
    const dashing = (flags & FIGHTER_FLAG_DASHING) !== 0;
    const revealed = (flags & FIGHTER_FLAG_REVEALED) !== 0;
    const hitFlash = (flags & FIGHTER_FLAG_HIT_FLASH) !== 0;
    const weaponSwing = (flags & FIGHTER_FLAG_WEAPON_SWING) !== 0;
    const stealthShimmer = (flags & FIGHTER_FLAG_STEALTH_SHIMMER) !== 0;
    const botTakeover = (flags & FIGHTER_FLAG_BOT_TAKEOVER) !== 0;

    const pendingOffers: RoyaleSkillOffer[] = [];
    let offerExpiresAt: number | null = null;
    if (row.length > 20 && Array.isArray(row[20]) && row[20].length >= 5) {
      const offersFlat = row[20];
      if (isFiniteNum(offersFlat[0])) {
        offerExpiresAt = elapsedSec + offersFlat[0] / 10;
        for (let i = 1; i + 3 < offersFlat.length; i += 4) {
          const sIdx = offersFlat[i];
          const curLv = offersFlat[i + 1];
          const nextLv = offersFlat[i + 2];
          const comboIdx = offersFlat[i + 3];
          if (
            !isFiniteNum(sIdx) ||
            !isFiniteNum(curLv) ||
            !isFiniteNum(nextLv) ||
            !isFiniteNum(comboIdx)
          ) {
            continue;
          }
          const skillId = ROYALE_SKILL_IDS[sIdx];
          if (!skillId) continue;
          pendingOffers.push({
            skillId,
            currentLevel: curLv,
            nextLevel: nextLv,
            completesComboId:
              comboIdx >= 0 ? (ROYALE_COMBO_IDS[comboIdx] ?? null) : null,
          });
        }
      }
    }

    const futureFlagSec = elapsedSec + 0.25;
    fighters.push({
      id,
      name,
      animal,
      weaponId,
      isBot,
      botTakeover,
      x,
      y,
      vx,
      vy,
      radius: ROYALE_FIGHTER_RADIUS,
      aimAngle: aimCentiRad / 100,
      alive,
      eliminatedAt: alive ? null : elapsedSec,
      placement: null,
      hp,
      maxHp,
      shield,
      maxShield,
      lastDamagedAt: 0,
      level,
      xp,
      totalXp: xp,
      kills,
      damageDealt: 0,
      cp,
      peakCp: cp,
      skills: unpackSkillsBits(skillsBits),
      combos: unpackCombosMask(combosMask),
      pendingOffers,
      queuedLevelUps: 0,
      offerExpiresAt,
      overdriveEnergy,
      isMostWanted,
      inBush,
      revealedUntil: revealed ? futureFlagSec : 0,
      cooldowns: unpackCooldowns(cdsPacked),
      basicHitStep: 0,
      lastBasicAt: 0,
      frozenUntil: frozen ? futureFlagSec : 0,
      frostStacks: 0,
      frostStackExpiresAt: 0,
      stunnedUntil: stunned ? futureFlagSec : 0,
      slowUntil: slowed ? futureFlagSec : 0,
      slowRatio: slowed ? 0.25 : 0,
      burnUntil: burning ? futureFlagSec : 0,
      burnDps: burning ? 14 : 0,
      burnOwnerId: null,
      speedBoostUntil: 0,
      speedBoostRatio: 0,
      silenceDashUntil: 0,
      invulnUntil: 0,
      stealthShimmerUntil: stealthShimmer ? futureFlagSec : 0,
      vampRageUntil: 0,
      lastAegisTickAt: 0,
      weaponSwingTimer: weaponSwing ? 0.12 : 0,
      spinTimer: spinning ? 0.2 : 0,
      dashTimer: dashing ? 0.12 : 0,
      dashVx: 0,
      dashVy: 0,
      hitFlashTimer: hitFlash ? 0.1 : 0,
      walkPhase: (elapsedSec * 8) % (Math.PI * 2),
      shielded,
      stunned,
      frozen,
      burning,
      slowed,
      spinning,
      dashing,
      revealed,
      hitFlash,
      weaponSwing,
      stealthShimmer,
    });
  }

  const projectiles: RoyaleProjectile[] = [];
  const rawProjectiles = Array.isArray(payload.p) ? payload.p : [];
  for (let i = 0; i + 5 < rawProjectiles.length; i += 6) {
    const rawId = rawProjectiles[i];
    if (typeof rawId !== 'string' && !isFiniteNum(rawId)) continue;
    const rawMeta = rawProjectiles[i + 1];
    const x = rawProjectiles[i + 2];
    const y = rawProjectiles[i + 3];
    const vx = rawProjectiles[i + 4];
    const vy = rawProjectiles[i + 5];
    if (
      !isFiniteNum(rawMeta) ||
      !isFiniteNum(x) ||
      !isFiniteNum(y) ||
      !isFiniteNum(vx) ||
      !isFiniteNum(vy)
    ) {
      continue;
    }
    const meta = rawMeta | 0;
    const kind = PROJECTILE_KINDS[meta & 7] ?? 'bolt';
    const isCombo = (meta & 8) !== 0;
    const ownerIdx = (meta >>> 4) & 15;
    const radius = Math.max(1, meta >>> 8);
    projectiles.push({
      id: decodeProjectileId(rawId),
      ownerId: fighters[ownerIdx]?.id ?? '',
      kind,
      x,
      y,
      vx,
      vy,
      radius,
      damage: 0,
      aoeRadius: kind === 'snowball' ? 52 : kind === 'energy_orb' ? 75 : 0,
      rangeRemaining: 100,
      piercing: kind === 'rail_bolt' || kind === 'ice_shard',
      ignoresWalls: kind === 'rail_bolt',
      hitIds: [],
      color: PROJECTILE_COLORS[kind],
      isCombo,
    });
  }

  const xpOrbs: RoyaleXpOrb[] = [];
  const rawOrbs = Array.isArray(payload.o) ? payload.o : [];
  for (let i = 0; i + 2 < rawOrbs.length; i += 3) {
    const x = rawOrbs[i];
    const y = rawOrbs[i + 1];
    const kxp = rawOrbs[i + 2];
    if (!isFiniteNum(x) || !isFiniteNum(y) || !isFiniteNum(kxp)) continue;
    const kind = XP_ORB_KINDS[kxp & 3] ?? 'small';
    const xp = kxp >>> 2;
    xpOrbs.push({
      id: `orb_${i / 3}`,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      xp,
      radius: XP_ORB_RADIUS[kind],
      createdAt: 0,
    });
  }

  const chests: RoyaleChest[] = [];
  if (Array.isArray(payload.ch)) {
    for (let idx = 0; idx < payload.ch.length; idx++) {
      const row = payload.ch[idx];
      if (!Array.isArray(row) || row.length < 5) continue;
      const [meta, x, y, hp, maxHp] = row;
      if (
        !isFiniteNum(meta) ||
        !isFiniteNum(x) ||
        !isFiniteNum(y) ||
        !isFiniteNum(hp) ||
        !isFiniteNum(maxHp)
      ) {
        continue;
      }
      const isGolden = (meta & 1) !== 0;
      chests.push({
        id: `chest_${idx}`,
        tier: isGolden ? 'golden' : 'medium',
        x,
        y,
        radius: isGolden ? 30 : 24,
        hp,
        maxHp,
        xpBurst: isGolden ? 320 : 180,
        healRatio: isGolden ? 0.45 : 0.3,
        active: (meta & 2) !== 0,
        opened: (meta & 4) !== 0,
        spawnAtSec: 0,
      });
    }
  }

  const hazards: RoyaleZoneHazard[] = [];
  if (Array.isArray(payload.hz)) {
    for (let idx = 0; idx < payload.hz.length; idx++) {
      const row = payload.hz[idx];
      if (!Array.isArray(row) || row.length < 7) continue;
      const [ownerIdx, kindCombo, x, y, radius, remTenths, durTenths] = row;
      if (
        !isFiniteNum(ownerIdx) ||
        !isFiniteNum(kindCombo) ||
        !isFiniteNum(x) ||
        !isFiniteNum(y) ||
        !isFiniteNum(radius) ||
        !isFiniteNum(remTenths) ||
        !isFiniteNum(durTenths)
      ) {
        continue;
      }
      const kind = HAZARD_KINDS[kindCombo & 7] ?? 'frost_zone';
      hazards.push({
        id: `hz_${idx}`,
        ownerId: fighters[ownerIdx]?.id ?? '',
        kind,
        x,
        y,
        radius,
        remainingSec: remTenths / 10,
        durationSec: Math.max(0.1, durTenths / 10),
        tickTimer: 0,
        dps: 0,
        silencesDash: (kindCombo & 16) !== 0,
        isCombo: (kindCombo & 8) !== 0,
      });
    }
  }

  const decoys: RoyaleDecoy[] = [];
  if (Array.isArray(payload.dc)) {
    for (let idx = 0; idx < payload.dc.length; idx++) {
      const row = payload.dc[idx];
      if (!Array.isArray(row) || row.length < 6) continue;
      const [ownerIdx, animalIdx, x, y, radius, remTenths] = row;
      if (
        !isFiniteNum(ownerIdx) ||
        !isFiniteNum(animalIdx) ||
        !isFiniteNum(x) ||
        !isFiniteNum(y) ||
        !isFiniteNum(radius) ||
        !isFiniteNum(remTenths)
      ) {
        continue;
      }
      decoys.push({
        id: `dc_${idx}`,
        ownerId: fighters[ownerIdx]?.id ?? '',
        animal: ANIMAL_IDS[animalIdx] ?? 'cat',
        x,
        y,
        radius,
        remainingSec: remTenths / 10,
        damage: 75,
        stunSec: 0.7,
        detonationRadius: 110,
      });
    }
  }

  const fx: RoyaleVisualFx[] = [];
  if (Array.isArray(payload.fx)) {
    for (let idx = 0; idx < payload.fx.length; idx++) {
      const row = payload.fx[idx];
      if (!Array.isArray(row) || row.length < 6) continue;
      const [kindIdx, x, y, radius, remTenths, durTenths, tx, ty, angleCenti] =
        row;
      if (
        !isFiniteNum(kindIdx) ||
        !isFiniteNum(x) ||
        !isFiniteNum(y) ||
        !isFiniteNum(radius) ||
        !isFiniteNum(remTenths) ||
        !isFiniteNum(durTenths)
      ) {
        continue;
      }
      const kind = FX_KINDS[kindIdx] ?? 'hit_spark';
      const item: RoyaleVisualFx = {
        id: `fx_${kindIdx}_${x}_${y}_${durTenths}`,
        kind,
        x,
        y,
        radius,
        remainingSec: remTenths / 10,
        durationSec: Math.max(0.1, durTenths / 10),
        color: FX_DEFAULT_COLORS[kind],
      };
      if (isFiniteNum(tx) && isFiniteNum(ty)) {
        item.tx = tx;
        item.ty = ty;
      }
      if (isFiniteNum(angleCenti)) {
        item.angle = angleCenti / 100;
      }
      fx.push(item);
    }
  }

  const killFeed: RoyaleKillFeedEntry[] = [];
  if (Array.isArray(payload.kf)) {
    for (let idx = 0; idx < payload.kf.length; idx++) {
      const row = payload.kf[idx];
      if (!Array.isArray(row) || row.length < 4) continue;
      const [killerIdx, victimIdx, meta, tsTenths] = row;
      if (
        !isFiniteNum(killerIdx) ||
        !isFiniteNum(victimIdx) ||
        !isFiniteNum(meta) ||
        !isFiniteNum(tsTenths)
      ) {
        continue;
      }
      const killer = killerIdx >= 0 ? fighters[killerIdx] : null;
      const victim = victimIdx >= 0 ? fighters[victimIdx] : null;
      if (!victim) continue;
      killFeed.push({
        id: `kf_${idx}_${tsTenths}`,
        killerId: killer?.id ?? null,
        killerName: killer?.name ?? 'Bão Tuyết',
        killerAnimal: killer?.animal ?? null,
        victimId: victim.id,
        victimName: victim.name,
        victimAnimal: victim.animal,
        wasMostWanted: (meta & 8) !== 0,
        cause: KILL_CAUSES[meta & 3] ?? 'weapon',
        timestampSec: tsTenths / 10,
      });
    }
  }

  const mwIdx = isFiniteNum(payload.mw) ? payload.mw : -1;
  const mostWantedId =
    mwIdx >= 0 && mwIdx < fighters.length ? fighters[mwIdx].id : null;
  const wnIdx = isFiniteNum(payload.wn) ? payload.wn : -1;
  const winnerId =
    wnIdx >= 0 && wnIdx < fighters.length ? fighters[wnIdx].id : null;

  const alertBanner: RoyaleAlertBanner | null =
    Array.isArray(payload.bn) &&
    payload.bn.length >= 2 &&
    isFiniteNum(payload.bn[0]) &&
    typeof payload.bn[1] === 'string'
      ? {
          tone: ALERT_TONES[payload.bn[0]] ?? 'info',
          text: payload.bn[1],
          expiresAt: elapsedSec + 2.5,
        }
      : null;

  return {
    phase,
    tick,
    elapsedSec,
    countdownSec: isFiniteNum(payload.cd) ? payload.cd / 10 : 0,
    fighters,
    projectiles,
    xpOrbs,
    chests,
    hazards,
    decoys,
    fx,
    killFeed,
    storm: {
      centerX: stormX,
      centerY: stormY,
      safeRadius: stormSafeRadius,
      damagePerSec: stormDps,
      phase: stormPhase,
      phaseLabel: STORM_PHASE_LABELS[stormPhase],
      nextShrinkInSec: stormNextShrinkTenths / 10,
    },
    mostWantedId,
    mostWantedWarned: elapsedSec >= 80,
    mostWantedRevealed: mostWantedId !== null,
    shrineCooldownLeftSec: isFiniteNum(payload.sc) ? payload.sc / 10 : 0,
    winnerId,
    alertBanner,
    nextEntitySeq: 0,
    rngState: 0,
  };
}

// ── Input Rate Limiting (Supabase Free 8Hz Cap + 2Hz Heartbeat + 0ms Flush) ─
export function shouldSendRoyaleInput(
  prev: RoyaleInput | null,
  next: RoyaleInput,
  elapsedMs: number,
): boolean {
  if (!prev) return true;

  // Immediate 0ms flush on any action rising edge or skill draft pick
  const actionTriggered =
    (next.skill1 && !prev.skill1) ||
    (next.skill2 && !prev.skill2) ||
    (next.dash && !prev.dash) ||
    (next.overdrive && !prev.overdrive) ||
    (next.basicAttack && !prev.basicAttack) ||
    Boolean(next.pickSkillId && next.pickSkillId !== prev.pickSkillId);

  if (actionTriggered) return true;

  // Periodic idle heartbeat (2 Hz)
  if (elapsedMs >= ROYALE_INPUT_HEARTBEAT_MS) return true;

  // Event-driven throttle ceiling (8 Hz)
  if (elapsedMs < ROYALE_INPUT_INTERVAL_MS) return false;

  // Skip redundant packets if movement/aim/attack state did not change meaningfully
  const moveChanged =
    Math.abs(next.moveX - prev.moveX) >= 0.05 ||
    Math.abs(next.moveY - prev.moveY) >= 0.05;
  const aimChanged =
    Math.abs(shortestAngleDiff(prev.aimAngle, next.aimAngle)) >= 0.1;
  const attackChanged = next.basicAttack !== prev.basicAttack;

  return moveChanged || aimChanged || attackChanged;
}

// ── Room Ordering, Host Election & Roster Builder ────────────────────────
export function sortRoyaleRoomMembers(
  members: readonly RoyaleRoomMember[],
): RoyaleRoomMember[] {
  return [...members].sort((a, b) => {
    if (a.joinedAt !== b.joinedAt) return a.joinedAt - b.joinedAt;
    return a.peerId.localeCompare(b.peerId);
  });
}

export function electRoyaleHost(
  members: readonly RoyaleRoomMember[],
): string | null {
  if (members.length === 0) return null;
  return sortRoyaleRoomMembers(members)[0]?.peerId ?? null;
}

export function buildOnlineRoyaleRoster(
  members: readonly RoyaleRoomMember[],
  settings: RoyaleRoomSettings,
): RoyaleFighterConfig[] {
  const orderedHumans = sortRoyaleRoomMembers(members).slice(0, ROYALE_MAX_HUMANS);
  const usedAnimals = new Set<AnimalId>();

  const roster: RoyaleFighterConfig[] = orderedHumans.map((member, idx) => {
    const animal = ANIMAL_IDS.includes(member.animal) ? member.animal : 'dog';
    const weaponId = ROYALE_WEAPON_IDS.includes(member.weaponId)
      ? member.weaponId
      : ROYALE_WEAPON_IDS[idx % ROYALE_WEAPON_IDS.length];
    usedAnimals.add(animal);
    return {
      id: member.peerId,
      name: member.name.trim() || `Người chơi ${idx + 1}`,
      animal,
      weaponId,
      isBot: false,
    };
  });

  if (!settings.fillWithBots) {
    return roster;
  }

  const clampedTarget = Math.max(
    roster.length,
    Math.min(12, Math.max(2, Math.round(settings.targetFighters))),
  );
  const botsNeeded = Math.max(0, clampedTarget - roster.length);
  if (botsNeeded === 0) return roster;

  const unusedAnimals = ANIMAL_IDS.filter((a) => !usedAnimals.has(a));
  const animalOrder = [...unusedAnimals, ...ANIMAL_IDS.filter((a) => usedAnimals.has(a))];

  for (let i = 0; i < botsNeeded; i++) {
    const animal = animalOrder[i % animalOrder.length];
    const weaponId = ROYALE_WEAPON_IDS[i % ROYALE_WEAPON_IDS.length];
    const baseName = BOT_NAMES_BY_ANIMAL[animal] ?? `Bot ${i + 1}`;
    const cycle = Math.floor(i / animalOrder.length);
    const name = cycle > 0 ? `${baseName} ${cycle + 1}` : baseName;
    roster.push({
      id: `bot_${i + 1}`,
      name,
      animal,
      weaponId,
      isBot: true,
      difficulty: settings.difficulty,
    });
  }

  return roster;
}

export function canStartRoyaleRoom(
  members: readonly RoyaleRoomMember[],
  settings: RoyaleRoomSettings,
): boolean {
  if (members.length === 0) return false;
  const activeHumans = sortRoyaleRoomMembers(members).slice(0, ROYALE_MAX_HUMANS);
  const hostId = electRoyaleHost(activeHumans);
  const totalFighters = buildOnlineRoyaleRoster(activeHumans, settings).length;
  if (totalFighters < 2) return false;

  for (const m of activeHumans) {
    if (m.peerId !== hostId && !m.ready) {
      return false;
    }
  }
  return true;
}
