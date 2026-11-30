import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  ROYALE_DISCONNECT_BOT_MS,
  ROYALE_INPUT_HEARTBEAT_MS,
  ROYALE_INPUT_INTERVAL_MS,
  ROYALE_INTERPOLATION_DELAY_MS,
  ROYALE_MAX_HUMANS,
  ROYALE_MAX_SNAPSHOT_FX,
  ROYALE_MAX_SNAPSHOT_ORBS,
  ROYALE_MAX_SNAPSHOT_PROJECTILES,
  ROYALE_SNAPSHOT_INTERVAL_MS,
  ROYALE_TARGET_FIGHTERS,
  buildOnlineRoyaleRoster,
  electRoyaleHost,
  isValidMatchSyncPayload,
  isValidPackedSnapshot,
  isValidRoomConfigPayload,
  packRoyaleSnapshot,
  sanitizeWireInputPayload,
  sanitizeWirePickSkillPayload,
  shouldSendRoyaleInput,
  unpackRoyaleSnapshot,
  type RoyaleFighterMeta,
  type RoyalePackedSnapshot,
  type RoyaleRoomMember,
  type RoyaleRoomSettings,
} from '../protocol.ts';
import { RoyaleSnapshotInterpolator } from '../snapshotInterpolation.ts';
import { createRoyaleWorld } from '../../sim/engine.ts';
import type {
  RoyaleFighterConfig,
  RoyaleInput,
  RoyaleProjectileKind,
  RoyaleWeaponId,
  RoyaleWorldState,
  RoyaleXpOrbKind,
} from '../../sim/types.ts';
import type { AnimalId } from '../../../../engine/types.ts';

const ANIMALS: AnimalId[] = [
  'dog',
  'cat',
  'duck',
  'shark',
  'dino',
  'panda',
  'chicken',
  'bunny',
];
const WEAPONS: RoyaleWeaponId[] = [
  'frostblade',
  'titan_shovel',
  'twin_claws',
  'frost_spear',
];

function createBusyWorld(): {
  world: RoyaleWorldState;
  meta: Record<string, RoyaleFighterMeta>;
} {
  const configs: RoyaleFighterConfig[] = Array.from({ length: 10 }, (_, i) => ({
    id: i < 4 ? `peer_${i + 1}` : `bot_${i - 3}`,
    name: i < 4 ? `Chiến Binh ${i + 1}` : `Bot ${i - 3}`,
    animal: ANIMALS[i % ANIMALS.length],
    weaponId: WEAPONS[i % WEAPONS.length],
    isBot: i >= 4,
    difficulty: 'medium',
  }));

  const world = createRoyaleWorld(configs, { seed: 4242, difficulty: 'medium' });
  world.phase = 'fighting';
  world.elapsedSec = 95.4;
  world.countdownSec = 0;
  world.mostWantedId = world.fighters[0].id;
  world.mostWantedWarned = true;
  world.mostWantedRevealed = true;
  world.storm = {
    phase: 'most_wanted',
    phaseLabel: 'Truy Nã Kẻ Mạnh Nhất',
    centerX: 1400,
    centerY: 1400,
    safeRadius: 892,
    damagePerSec: 14,
    nextShrinkInSec: 69.6,
  };
  world.alertBanner = {
    text: '👑 Truy nã Chiến Binh 1!',
    tone: 'danger',
    expiresAt: 100,
  };

  // Populate rich state across all 10 fighters
  world.fighters.forEach((f, idx) => {
    f.x = 400 + idx * 180;
    f.y = 500 + (idx % 5) * 320;
    f.vx = (idx % 2 === 0 ? 1 : -1) * 140;
    f.vy = (idx % 3 === 0 ? 1 : -1) * 90;
    f.aimAngle = -Math.PI + idx * 0.6;
    f.hp = Math.max(40, f.maxHp - idx * 18);
    f.shield = idx % 2 === 0 ? 45 : 0;
    f.maxShield = 60;
    f.level = 1 + (idx % 6);
    f.xp = 35 + idx * 12;
    f.kills = idx % 4;
    f.cp = 400 + idx * 185;
    f.overdriveEnergy = (idx * 17) % 101;
    f.isMostWanted = idx === 0;
    f.inBush = idx === 1;
    f.stunnedUntil = idx === 2 ? world.elapsedSec + 0.5 : 0;
    f.frozenUntil = idx === 3 ? world.elapsedSec + 0.6 : 0;
    f.burnUntil = idx === 4 ? world.elapsedSec + 2.0 : 0;
    f.slowUntil = idx === 5 ? world.elapsedSec + 1.2 : 0;
    f.spinTimer = idx === 0 ? 0.4 : 0;
    f.dashTimer = idx === 6 ? 0.15 : 0;
    f.botTakeover = idx === 3;
    f.skills = {
      weapon_skill1_up: 2,
      passive_volt: idx === 0 ? 1 : 0,
      passive_frost: idx % 3 === 0 ? 2 : 1,
    };
    f.combos = idx === 0 ? ['stormblade', 'king_slayer'] : idx === 1 ? ['phantom_bomb'] : [];
    f.cooldowns = {
      basic: 0.2,
      skill1: 2.4,
      skill2: 3.1,
      dash: 1.5,
      overdrive: 0,
    };
  });

  // Give local player active level-up offers
  world.fighters[0].pendingOffers = [
    {
      skillId: 'passive_phantom',
      currentLevel: 0,
      nextLevel: 1,
      completesComboId: 'mist_assassin',
    },
    {
      skillId: 'weapon_tempo',
      currentLevel: 1,
      nextLevel: 2,
      completesComboId: null,
    },
    {
      skillId: 'passive_aegis',
      currentLevel: 0,
      nextLevel: 1,
      completesComboId: null,
    },
  ];
  world.fighters[0].offerExpiresAt = world.elapsedSec + 8.5;

  // Populate 40 projectiles
  const projKinds: RoyaleProjectileKind[] = [
    'bolt',
    'fan_bolt',
    'rail_bolt',
    'snowball',
    'energy_orb',
    'ice_shard',
    'homing_mark',
  ];
  world.projectiles = Array.from({ length: 40 }, (_, i) => ({
    id: `proj_${i + 1}`,
    ownerId: world.fighters[i % 10].id,
    kind: projKinds[i % projKinds.length],
    x: 300 + ((i * 57) % 2200),
    y: 300 + ((i * 89) % 2200),
    vx: 620,
    vy: -240,
    radius: 8 + (i % 5),
    damage: 30,
    aoeRadius: 0,
    rangeRemaining: 300,
    piercing: i % 4 === 0,
    ignoresWalls: i % 5 === 0,
    hitIds: [],
    color: '#38BDF8',
    isCombo: i % 6 === 0,
  }));

  // Populate 80 XP orbs
  const orbKinds: RoyaleXpOrbKind[] = ['small', 'medium', 'crystal', 'soul'];
  world.xpOrbs = Array.from({ length: 80 }, (_, i) => {
    const kind = orbKinds[i % orbKinds.length];
    return {
      id: `orb_${i + 1}`,
      kind,
      x: 250 + ((i * 73) % 2300),
      y: 250 + ((i * 101) % 2300),
      vx: 0,
      vy: 0,
      xp: kind === 'small' ? 18 : kind === 'medium' ? 40 : kind === 'crystal' ? 90 : 140,
      radius: kind === 'crystal' ? 14 : kind === 'soul' ? 11 : kind === 'medium' ? 10 : 7,
      createdAt: 10,
    };
  });

  // Add hazards, decoys, fx, killFeed
  world.hazards = [
    {
      id: 'haz_1',
      ownerId: world.fighters[3].id,
      kind: 'frost_zone',
      x: 1320,
      y: 1410,
      radius: 125,
      remainingSec: 2.1,
      durationSec: 3.2,
      tickTimer: 0.2,
      dps: 24,
      slowRatio: 0.32,
      isCombo: true,
    },
  ];
  world.decoys = [
    {
      id: 'dec_1',
      ownerId: world.fighters[1].id,
      animal: 'cat',
      x: 900,
      y: 950,
      radius: 20,
      remainingSec: 0.8,
      damage: 75,
      stunSec: 0.7,
      detonationRadius: 110,
    },
  ];
  world.fx = [
    {
      id: 'fx_1',
      kind: 'lightning_arc',
      x: 400,
      y: 500,
      tx: 580,
      ty: 820,
      radius: 10,
      remainingSec: 0.25,
      durationSec: 0.3,
      color: '#38BDF8',
    },
  ];
  world.killFeed = [
    {
      id: 'kf_1',
      killerId: world.fighters[0].id,
      killerName: world.fighters[0].name,
      killerAnimal: world.fighters[0].animal,
      victimId: world.fighters[9].id,
      victimName: world.fighters[9].name,
      victimAnimal: world.fighters[9].animal,
      wasMostWanted: false,
      cause: 'combo',
      timestampSec: 94.0,
    },
  ];

  const meta: Record<string, RoyaleFighterMeta> = {};
  for (const c of configs) {
    meta[c.id] = {
      name: c.name,
      animal: c.animal,
      weaponId: c.weaponId,
      isBot: c.isBot,
    };
  }

  return { world, meta };
}

test('Protocol constants match Supabase Free-tier network budget', () => {
  assert.equal(ROYALE_MAX_HUMANS, 4);
  assert.equal(ROYALE_TARGET_FIGHTERS, 10);
  assert.equal(ROYALE_SNAPSHOT_INTERVAL_MS, 100);
  assert.equal(ROYALE_INPUT_INTERVAL_MS, 125);
  assert.equal(ROYALE_INPUT_HEARTBEAT_MS, 500);
  assert.equal(ROYALE_INTERPOLATION_DELAY_MS, 120);
  assert.equal(ROYALE_DISCONNECT_BOT_MS, 5000);
  assert.equal(ROYALE_MAX_SNAPSHOT_PROJECTILES, 48);
  assert.equal(ROYALE_MAX_SNAPSHOT_ORBS, 80);
  assert.equal(ROYALE_MAX_SNAPSHOT_FX, 24);
});

test('packRoyaleSnapshot stays under 3.5 KB for 10 fighters, 40 projectiles & 80 orbs and unpacks losslessly', () => {
  const { world, meta } = createBusyWorld();
  const packed = packRoyaleSnapshot(world, 572);
  const serialized = JSON.stringify(packed);
  const byteLength = new TextEncoder().encode(serialized).length;

  assert.ok(
    byteLength < 3500,
    `Expected packed snapshot < 3500 bytes (< 3.5 KB), got ${byteLength} bytes`,
  );

  const unpacked = unpackRoyaleSnapshot(packed, meta);
  assert.equal(unpacked.tick, 572);
  assert.equal(unpacked.phase, 'fighting');
  assert.ok(Math.abs(unpacked.elapsedSec - 95.4) < 0.15);
  assert.equal(unpacked.mostWantedId, 'peer_1');
  assert.equal(unpacked.storm.safeRadius, 892);
  assert.equal(unpacked.storm.phase, 'most_wanted');
  assert.equal(unpacked.storm.damagePerSec, 14);
  assert.equal(unpacked.fighters.length, 10);
  assert.equal(unpacked.projectiles.length, 40);
  assert.equal(unpacked.xpOrbs.length, 80);
  assert.equal(unpacked.hazards.length, 1);
  assert.equal(unpacked.decoys.length, 1);
  assert.equal(unpacked.fx.length, 1);
  assert.equal(unpacked.killFeed.length, 1);
  assert.equal(unpacked.alertBanner?.tone, 'danger');
  assert.equal(unpacked.alertBanner?.text, '👑 Truy nã Chiến Binh 1!');

  const f0 = unpacked.fighters[0];
  assert.equal(f0.id, 'peer_1');
  assert.equal(f0.name, 'Chiến Binh 1');
  assert.equal(f0.animal, 'dog');
  assert.equal(f0.weaponId, 'frostblade');
  assert.equal(f0.isBot, false);
  assert.equal(f0.x, 400);
  assert.equal(f0.y, 500);
  assert.equal(f0.hp, world.fighters[0].hp);
  assert.equal(f0.cp, world.fighters[0].cp);
  assert.equal(f0.isMostWanted, true);
  assert.equal(f0.shielded, true);
  assert.equal(f0.spinning, true);
  assert.deepEqual(f0.combos, ['stormblade', 'king_slayer']);
  assert.equal(f0.skills.weapon_skill1_up, 2);
  assert.equal(f0.skills.passive_volt, 1);
  assert.equal(f0.skills.passive_frost, 2);
  assert.equal(f0.pendingOffers.length, 3);
  assert.equal(f0.pendingOffers[0].skillId, 'passive_phantom');
  assert.equal(f0.pendingOffers[0].completesComboId, 'mist_assassin');

  // Verify status bitmasks across other fighters
  assert.equal(unpacked.fighters[1].inBush, true);
  assert.equal(unpacked.fighters[2].stunned, true);
  assert.equal(unpacked.fighters[3].frozen, true);
  assert.equal(unpacked.fighters[3].botTakeover, true);
  assert.equal(unpacked.fighters[4].burning, true);
  assert.equal(unpacked.fighters[5].slowed, true);
  assert.equal(unpacked.fighters[6].dashing, true);

  // Verify entity caps when world overflows limits
  for (let i = 0; i < 20; i++) {
    world.projectiles.push({ ...world.projectiles[0], id: `proj_extra_${i}` });
    world.xpOrbs.push({ ...world.xpOrbs[0], id: `orb_extra_${i}`, kind: 'small', xp: 18 });
    world.fx.push({ ...world.fx[0], id: `fx_extra_${i}` });
  }
  const cappedPacked = packRoyaleSnapshot(world, 573);
  const cappedUnpacked = unpackRoyaleSnapshot(cappedPacked, meta);
  assert.ok(cappedUnpacked.projectiles.length <= ROYALE_MAX_SNAPSHOT_PROJECTILES);
  assert.ok(cappedUnpacked.xpOrbs.length <= ROYALE_MAX_SNAPSHOT_ORBS);
  assert.ok(cappedUnpacked.fx.length <= ROYALE_MAX_SNAPSHOT_FX);
  // High-value soul orbs must be prioritized over small orbs when culling
  const soulCount = cappedUnpacked.xpOrbs.filter((o) => o.kind === 'soul').length;
  assert.equal(soulCount, 20);
});

test('shouldSendRoyaleInput enforces 8Hz throttle, 2Hz idle heartbeat, and 0ms action edge flush', () => {
  const base: RoyaleInput = {
    moveX: 0,
    moveY: 0,
    aimAngle: 0,
    basicAttack: false,
    skill1: false,
    skill2: false,
    dash: false,
    overdrive: false,
  };

  // First input always sends immediately
  assert.equal(shouldSendRoyaleInput(null, base, 0), true);

  // Steady movement change is throttled below 125ms, sent at >= 125ms
  const moved: RoyaleInput = { ...base, moveX: 1, moveY: 0 };
  assert.equal(shouldSendRoyaleInput(base, moved, 50), false);
  assert.equal(shouldSendRoyaleInput(base, moved, 124), false);
  assert.equal(shouldSendRoyaleInput(base, moved, 125), true);

  // Small movement/aim jitter below threshold is skipped until 500ms heartbeat
  const tinyJitter: RoyaleInput = { ...moved, moveX: 0.98, aimAngle: 0.04 };
  assert.equal(shouldSendRoyaleInput(moved, tinyJitter, 125), false);
  assert.equal(shouldSendRoyaleInput(moved, tinyJitter, 499), false);
  assert.equal(shouldSendRoyaleInput(moved, tinyJitter, 500), true);

  // Wrap-around aim jitter across +PI / -PI is treated as small diff (< 0.1 rad)
  const nearPiA: RoyaleInput = { ...base, aimAngle: Math.PI - 0.02 };
  const nearPiB: RoyaleInput = { ...base, aimAngle: -Math.PI + 0.02 };
  assert.equal(shouldSendRoyaleInput(nearPiA, nearPiB, 150), false);

  // Meaningful aim turn >= 0.1 rad sends at 125ms
  const turned: RoyaleInput = { ...base, aimAngle: 0.2 };
  assert.equal(shouldSendRoyaleInput(base, turned, 125), true);

  // Action edges flush IMMEDIATELY at 0ms
  assert.equal(shouldSendRoyaleInput(base, { ...base, skill1: true }, 0), true);
  assert.equal(shouldSendRoyaleInput(base, { ...base, skill2: true }, 0), true);
  assert.equal(shouldSendRoyaleInput(base, { ...base, dash: true }, 0), true);
  assert.equal(shouldSendRoyaleInput(base, { ...base, overdrive: true }, 0), true);
  assert.equal(shouldSendRoyaleInput(base, { ...base, basicAttack: true }, 0), true);
  assert.equal(
    shouldSendRoyaleInput(base, { ...base, pickSkillId: 'passive_volt' }, 0),
    true,
  );

  // Held skill key (no rising edge) does NOT spam at 16ms
  const holdingQ: RoyaleInput = { ...base, skill1: true };
  assert.equal(shouldSendRoyaleInput(holdingQ, holdingQ, 16), false);
});

test('RoyaleSnapshotInterpolator smoothly interpolates fighters, shortest-angle aim, projectiles, and bounded extrapolation', () => {
  const interpolator = new RoyaleSnapshotInterpolator();
  assert.equal(interpolator.sample(1000), null);

  const { world: w1, meta } = createBusyWorld();
  w1.fighters[0].x = 1000;
  w1.fighters[0].y = 1000;
  w1.fighters[0].vx = 200;
  w1.fighters[0].vy = 0;
  w1.fighters[0].aimAngle = Math.PI - 0.1; // ~3.04 rad
  w1.projectiles = [
    {
      ...w1.projectiles[0],
      id: 'proj_99',
      x: 500,
      y: 600,
      vx: 800,
      vy: 0,
    },
  ];
  const s1 = unpackRoyaleSnapshot(packRoyaleSnapshot(w1, 10), meta);

  const { world: w2 } = createBusyWorld();
  w2.elapsedSec = 95.5;
  w2.fighters[0].x = 1020;
  w2.fighters[0].y = 1040;
  w2.fighters[0].vx = 200;
  w2.fighters[0].vy = 400;
  w2.fighters[0].aimAngle = -Math.PI + 0.1; // ~-3.04 rad (0.2 rad across wrap)
  w2.projectiles = [
    {
      ...w1.projectiles[0],
      id: 'proj_99',
      x: 580,
      y: 600,
      vx: 800,
      vy: 0,
    },
  ];
  const s2 = unpackRoyaleSnapshot(packRoyaleSnapshot(w2, 11), meta);

  interpolator.push(s1, 1000);
  interpolator.push(s2, 1100);
  // Stale/duplicate tick should be ignored
  interpolator.push(s1, 1150);

  // Sample midpoint: renderTime = nowMs - 120 = 1050 => t = 0.5
  const mid = interpolator.sample(1170);
  assert.ok(mid);
  const midF0 = mid.fighters[0];
  assert.ok(Math.abs(midF0.x - 1010) < 1e-6, `Expected x=1010, got ${midF0.x}`);
  assert.ok(Math.abs(midF0.y - 1020) < 1e-6, `Expected y=1020, got ${midF0.y}`);
  // Shortest-angle midpoint between +PI-0.1 and -PI+0.1 is +-PI (|angle| close to PI, NOT 0!)
  assert.ok(
    Math.abs(Math.abs(midF0.aimAngle) - Math.PI) < 0.05,
    `Expected shortest-angle wrap near +-PI, got ${midF0.aimAngle}`,
  );
  assert.ok(Number.isFinite(midF0.x) && Number.isFinite(midF0.y) && Number.isFinite(midF0.aimAngle));

  const midProj = mid.projectiles.find((p) => p.id === 'proj_99');
  assert.ok(midProj);
  assert.ok(Math.abs(midProj.x - 540) < 1e-6, `Expected projectile x=540, got ${midProj.x}`);

  // Gentle velocity extrapolation when slightly past latest snapshot:
  // renderTime = 1280 - 120 = 1160 => +60ms past s2 (receivedAt=1100)
  const extrap = interpolator.sample(1280);
  assert.ok(extrap);
  assert.ok(
    Math.abs(extrap.fighters[0].x - (1020 + 200 * 0.06)) < 0.5,
    `Expected x~1032, got ${extrap.fighters[0].x}`,
  );

  // Extrapolation must be strictly bounded to <= 120ms even if network stalls for 2 seconds
  const longStall = interpolator.sample(4000);
  assert.ok(longStall);
  assert.ok(
    Math.abs(longStall.fighters[0].x - (1020 + 200 * 0.12)) < 0.5,
    `Expected bounded extrap x~1044, got ${longStall.fighters[0].x}`,
  );
  assert.ok(!Number.isNaN(longStall.fighters[0].x));

  interpolator.reset();
  assert.equal(interpolator.sample(4100), null);
});

test('buildOnlineRoyaleRoster caps humans at 4, fills bots up to targetFighters, and electRoyaleHost picks oldest joinedAt', () => {
  const members: RoyaleRoomMember[] = [
    { peerId: 'peer_c', name: 'C', animal: 'dog', weaponId: 'frostblade', ready: true, joinedAt: 300 },
    { peerId: 'peer_a', name: 'A', animal: 'cat', weaponId: 'frost_spear', ready: true, joinedAt: 100 },
    { peerId: 'peer_b', name: 'B', animal: 'duck', weaponId: 'titan_shovel', ready: true, joinedAt: 100 },
    { peerId: 'peer_d', name: 'D', animal: 'shark', weaponId: 'twin_claws', ready: true, joinedAt: 400 },
    { peerId: 'peer_e', name: 'E', animal: 'dino', weaponId: 'frostblade', ready: true, joinedAt: 500 },
    { peerId: 'peer_f', name: 'F', animal: 'panda', weaponId: 'frost_spear', ready: true, joinedAt: 600 },
  ];

  // Host election: oldest joinedAt (100), tie broken lexically ('peer_a' < 'peer_b')
  assert.equal(electRoyaleHost(members), 'peer_a');

  const settingsWithBots: RoyaleRoomSettings = {
    fillWithBots: true,
    targetFighters: 10,
    difficulty: 'hard',
  };
  const roster = buildOnlineRoyaleRoster(members, settingsWithBots);
  assert.equal(roster.length, 10);

  const humans = roster.filter((r) => !r.isBot);
  const bots = roster.filter((r) => r.isBot);
  assert.equal(humans.length, ROYALE_MAX_HUMANS);
  assert.equal(bots.length, 6);
  assert.deepEqual(
    humans.map((h) => h.id),
    ['peer_a', 'peer_b', 'peer_c', 'peer_d'],
  );
  assert.equal(humans[0].weaponId, 'frost_spear');
  assert.equal(humans[0].animal, 'cat');

  // First 4 bots should prefer animals unused by the 4 humans
  const humanAnimals = new Set(humans.map((h) => h.animal));
  for (let i = 0; i < 4; i++) {
    assert.equal(humanAnimals.has(bots[i].animal), false);
  }
  // Bots cover all 4 weapons
  const botWeapons = new Set(bots.map((b) => b.weaponId));
  assert.equal(botWeapons.size, 4);

  // Without bot fill: strictly capped at 4 humans
  const noBotRoster = buildOnlineRoyaleRoster(members, {
    fillWithBots: false,
    targetFighters: 10,
    difficulty: 'medium',
  });
  assert.equal(noBotRoster.length, 4);
  assert.ok(noBotRoster.every((r) => !r.isBot));
});

test('runtime wire payload validators reject malformed payloads without throwing', () => {
  const { world } = createBusyWorld();
  const validSnap = packRoyaleSnapshot(world, 100);

  assert.equal(isValidPackedSnapshot(validSnap), true);
  assert.equal(isValidPackedSnapshot(null), false);
  assert.equal(isValidPackedSnapshot(undefined), false);
  assert.equal(isValidPackedSnapshot('snapshot'), false);
  assert.equal(isValidPackedSnapshot([]), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, t: Number.NaN }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, e: Infinity }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, s: [0, 0, 100, 5] }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, s: [0, 0, Number.NaN, 5, 0] }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, f: 'bad' }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, p: null }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, o: {} }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, ch: 'bad' }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, hz: 123 }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, dc: {} }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, fx: null }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, kf: 'bad' }), false);
  assert.equal(isValidPackedSnapshot({ ...validSnap, bn: ['oops'] }), false);
  assert.equal(
    isValidPackedSnapshot({
      ...validSnap,
      f: [[...validSnap.f[0].slice(0, 20), 'bad_offers']],
    }),
    false,
  );

  // sanitizeWireInputPayload
  assert.equal(sanitizeWireInputPayload(null), null);
  assert.equal(sanitizeWireInputPayload([]), null);
  assert.equal(
    sanitizeWireInputPayload({
      matchNonce: 1,
      peerId: '',
      seq: 1,
      input: { moveX: 0, moveY: 0, aimAngle: 0 },
    }),
    null,
  );
  assert.equal(
    sanitizeWireInputPayload({
      matchNonce: 1,
      peerId: 'p1',
      seq: Number.NaN,
      input: { moveX: 0, moveY: 0, aimAngle: 0 },
    }),
    null,
  );
  assert.equal(
    sanitizeWireInputPayload({
      matchNonce: 1,
      peerId: 'p1',
      seq: 2,
      input: { moveX: Number.POSITIVE_INFINITY, moveY: 0, aimAngle: 0 },
    }),
    null,
  );

  const sanitizedInput = sanitizeWireInputPayload({
    matchNonce: 3,
    peerId: 'p1',
    seq: 7,
    input: {
      moveX: 5,
      moveY: -4,
      aimAngle: 99,
      basicAttack: true,
      skill1: 'yes',
      skill2: false,
      dash: 1,
      overdrive: false,
      pickSkillId: 'not_a_real_skill',
    },
  });
  assert.ok(sanitizedInput);
  assert.equal(sanitizedInput.input.moveX, 1);
  assert.equal(sanitizedInput.input.moveY, -1);
  assert.equal(sanitizedInput.input.aimAngle, Math.PI);
  assert.equal(sanitizedInput.input.basicAttack, true);
  assert.equal(sanitizedInput.input.skill1, false);
  assert.equal(sanitizedInput.input.dash, false);
  assert.equal(sanitizedInput.input.pickSkillId, null);

  const validPickInput = sanitizeWireInputPayload({
    matchNonce: 3,
    peerId: 'p1',
    seq: 8,
    input: {
      moveX: 0.5,
      moveY: -0.5,
      aimAngle: 0.25,
      basicAttack: false,
      skill1: false,
      skill2: false,
      dash: false,
      overdrive: true,
      pickSkillId: 'passive_volt',
    },
  });
  assert.ok(validPickInput);
  assert.equal(validPickInput.input.pickSkillId, 'passive_volt');
  assert.equal(validPickInput.input.overdrive, true);

  // sanitizeWirePickSkillPayload
  assert.equal(sanitizeWirePickSkillPayload(null), null);
  assert.equal(
    sanitizeWirePickSkillPayload({ matchNonce: 1, peerId: 'p1', skillId: 'bogus' }),
    null,
  );
  assert.equal(
    sanitizeWirePickSkillPayload({ matchNonce: 1, peerId: 123, skillId: 'passive_volt' }),
    null,
  );
  const validPick = sanitizeWirePickSkillPayload({
    matchNonce: 2,
    peerId: 'p2',
    skillId: 'weapon_tempo',
    seq: 4,
  });
  assert.deepEqual(validPick, {
    matchNonce: 2,
    peerId: 'p2',
    skillId: 'weapon_tempo',
    seq: 4,
  });

  // isValidRoomConfigPayload & isValidMatchSyncPayload
  const validSettings: RoyaleRoomSettings = {
    fillWithBots: true,
    targetFighters: 10,
    difficulty: 'medium',
  };
  assert.equal(isValidRoomConfigPayload({ settings: validSettings }), true);
  assert.equal(isValidRoomConfigPayload({ settings: { ...validSettings, difficulty: 'insane' } }), false);
  assert.equal(isValidRoomConfigPayload(null), false);

  const validMatchSync = {
    matchNonce: 1,
    hostPeerId: 'host_1',
    phase: 'countdown',
    seed: 12345,
    roster: [],
    settings: validSettings,
    result: null,
  };
  assert.equal(isValidMatchSyncPayload(validMatchSync), true);
  assert.equal(isValidMatchSyncPayload({ ...validMatchSync, phase: 'matchOver' }), true);
  assert.equal(isValidMatchSyncPayload({ ...validMatchSync, roster: null }), true);
  assert.equal(isValidMatchSyncPayload({ ...validMatchSync, phase: 'unknown' }), false);
  assert.equal(isValidMatchSyncPayload({ ...validMatchSync, hostPeerId: '' }), false);
  assert.equal(isValidMatchSyncPayload({ ...validMatchSync, roster: 'bad' }), false);
  assert.equal(isValidMatchSyncPayload(undefined), false);
});

test('unpackRoyaleSnapshot survives malformed/empty optional arrays and inner rows safely', () => {
  const { world, meta } = createBusyWorld();
  const base = packRoyaleSnapshot(world, 200);
  const malformed = {
    ...base,
    f: [
      'not-an-array',
      ['short_row', 1, 2],
      [...base.f[0].slice(0, 20), 'bad_offers'],
      [...base.f[1].slice(0, 20), [50, 'bad_skill', 0, 1, -1]],
    ],
    p: ['bad_proj', 1, 2],
    o: [100, Number.NaN, 5],
    ch: ['bad', [1, 2], [1, 100, 200, 50, 50]],
    hz: ['bad', [0, 1]],
    dc: [null, [0]],
    fx: [{}, [0, 10, 20]],
    kf: ['bad', [0, 1]],
    bn: ['not_a_tone'],
  } as unknown as RoyalePackedSnapshot;

  const unpacked = unpackRoyaleSnapshot(malformed, meta);
  assert.equal(unpacked.fighters.length, 2);
  assert.equal(unpacked.fighters[0].pendingOffers.length, 0);
  assert.equal(unpacked.fighters[1].pendingOffers.length, 0);
  assert.equal(unpacked.projectiles.length, 0);
  assert.equal(unpacked.xpOrbs.length, 0);
  assert.equal(unpacked.chests.length, 1);
  assert.equal(unpacked.hazards.length, 0);
  assert.equal(unpacked.decoys.length, 0);
  assert.equal(unpacked.fx.length, 0);
  assert.equal(unpacked.killFeed.length, 0);
  assert.equal(unpacked.alertBanner, null);

  // Empty optional arrays
  const emptyOpts: RoyalePackedSnapshot = {
    ...base,
    ch: [],
    hz: [],
    dc: [],
    fx: [],
    kf: [],
    bn: undefined,
  };
  const unpackedEmpty = unpackRoyaleSnapshot(emptyOpts, meta);
  assert.equal(unpackedEmpty.chests.length, 0);
  assert.equal(unpackedEmpty.hazards.length, 0);
  assert.equal(unpackedEmpty.decoys.length, 0);
  assert.equal(unpackedEmpty.fx.length, 0);
  assert.equal(unpackedEmpty.killFeed.length, 0);
  assert.equal(unpackedEmpty.alertBanner, null);
});
