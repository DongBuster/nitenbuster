# PAWS Arena — Weapon Royale Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use `subagent-driven-development` or `executing-plans` to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking. Note: Do NOT run `git commit` or `git push` automatically; keep all changes local until explicitly approved by the user.

**Goal:** Replace the standalone Brawl Arena (`src/screens/BrawlScreen.tsx`) with **PAWS Arena: Weapon Royale** — a Top-down 2.5D Canvas PvP Battle Royale featuring 4 selectable weapons, a `2800 × 2800 px` 5-zone map, XP farming & PvP loot drops, non-blocking level-up weapon/passive skill drafting with 8 synergy combos, a `01:30` Most Wanted map reveal, and Supabase Free-tier optimized online multiplayer (max 4 humans + AI bots filling to 10 fighters).

**Architecture:** All Weapon Royale code lives cleanly under `src/brawl/royale/` divided into four focused layers (`sim/`, `online/`, `render/`, `ui/`). Legacy `src/brawl/` modules (`partyMotion.ts`, `EventBrawlAdapter` imports) remain untouched so Event Mode, Coop, Glass Carry, and 3D CharacterRig keep working with zero regressions. Simulation is pure deterministic TypeScript (`node:test` compatible with explicit `.ts` imports).

**Tech Stack:** React 19, TypeScript 5.8, Tailwind CSS v4, HTML5 Canvas 2D (Top-down 2.5D Y-sorted renderer), `lucide-react`, Supabase Realtime Presence/Broadcast + existing `HostStarTransport` WebRTC P2P star transport, `node --experimental-strip-types --test`.

**Spec:** `docs/superpowers/specs/2026-11-29-brawl-weapon-royale-design.md`

## Global Constraints

- **Integration:** Option B — replace `src/screens/BrawlScreen.tsx` and update the Brawl card in `src/screens/ModeSelectScreen.tsx`; do NOT break or delete legacy `src/brawl/sim/partyMotion.ts` or any file imported by `src/event/`, `src/coop/`, `src/glass/`, or `src/scene3d/`.
- **Imports in `sim/` and `online/`:** Always use explicit `.ts` file extensions for relative imports inside pure logic modules so `node --experimental-strip-types --test` executes directly without a bundler.
- **No New Dependencies:** Use only existing workspace packages (`react`, `lucide-react`, `@supabase/supabase-js`, existing `AnimalAvatar`, `getAnimalAvatarTheme`, `playSfx`, `HostStarTransport`).
- **Supabase Free-Tier Limits:** `ROYALE_MAX_HUMANS = 4`, default `ROYALE_TARGET_FIGHTERS = 10` (offline `8 / 10 / 12`), snapshot interval `100ms` (`10 Hz`), event-driven input cap `125ms` (`8 Hz`) with immediate flush on skill/dash/pick-skill, payload `< 3.5 KB`, `HostStarTransport` P2P preferred with relay fallback.
- **UI & Accessibility:** Non-blocking Level-Up bar (`1 / 2 / 3` keys + clickable `<button>` cards + 10s auto-pick), semantic buttons, `AnimalAvatar` in lobby/HUD/top-CP/results, mobile touch controls + desktop keyboard/mouse.
- **Safety:** Never commit, push, or modify unrelated files (such as `src/survival/`).

---

### Task 1: Core Types, Weapon/Skill/Combo Catalog & XP Curve

**Files:**
- Create: `src/brawl/royale/sim/types.ts`
- Create: `src/brawl/royale/sim/catalog.ts`
- Test: `src/brawl/royale/sim/__tests__/catalog.test.ts`

**Interfaces:**
- Produces in `types.ts`: `RoyaleWeaponId`, `RoyaleSkillId`, `RoyaleComboId`, `RoyaleDifficulty`, `RoyalePhase`, `RoyaleInput`, `RoyaleSkillOffer`, `RoyaleFighterEntity`, `RoyaleProjectile`, `RoyaleXpOrb`, `RoyaleChest`, `RoyaleZoneHazard`, `RoyaleVisualFx`, `RoyaleWorldState`, `RoyaleHudSnapshot`, `RoyaleFighterSummary`, `RoyaleMatchResult`.
- Produces in `catalog.ts`: `ROYALE_MAX_LEVEL`, `ROYALE_XP_TABLE`, `ROYALE_WEAPONS`, `ROYALE_SKILLS`, `ROYALE_COMBOS`, `getWeaponSpec(id)`, `getSkillSpec(id)`, `getComboSpec(id)`, `getXpForNextLevel(level)`, `getActiveCombosForFighter(weaponId, skills)`.

- [ ] **Step 1: Write failing catalog unit tests**

Create `src/brawl/royale/sim/__tests__/catalog.test.ts` testing:
1. All 4 weapons (`frostblade`, `titan_shovel`, `frost_crossbow`, `cryo_staff`) exist with valid positive stats.
2. All 12 skills (4 weapon augments + 8 universal passives) exist with `maxLevel = 3`.
3. All 8 synergy combos exist and `getActiveCombosForFighter()` unlocks weapon-specific combos (`stormblade`, `magma_quake`, `glacial_volley`, `magnetic_storm`) ONLY when matching weapon + required skills are owned, and unlocks universal combos (`phantom_bomb`, `immortal_fury`, `mist_assassin`, `king_slayer`) for any weapon.
4. `getXpForNextLevel(1)` returns `80`, strictly increasing up to `ROYALE_MAX_LEVEL = 12`, and `0` at max level.

- [ ] **Step 2: Run test to verify failure**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/catalog.test.ts`
Expected: FAIL (module not found).

- [ ] **Step 3: Implement `types.ts` and `catalog.ts`**

Implement full TypeScript interfaces in `src/brawl/royale/sim/types.ts` and exact spec tables/helpers in `src/brawl/royale/sim/catalog.ts`.

- [ ] **Step 4: Run test to verify pass**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/catalog.test.ts`
Expected: PASS.

---

### Task 2: Map Layout (`2800×2800`), Storm Schedule & Combat Power / `01:30` Most Wanted System

**Files:**
- Create: `src/brawl/royale/sim/mapLayout.ts`
- Create: `src/brawl/royale/sim/combatPower.ts`
- Test: `src/brawl/royale/sim/__tests__/combatPower.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `catalog.ts`.
- Produces in `mapLayout.ts`: `ROYALE_WORLD_SIZE = 2800`, `ROYALE_CENTER = 1400`, `ROYALE_ZONES`, `ROYALE_OBSTACLES`, `ROYALE_BUSHES`, `ROYALE_HEALING_SHRINE`, `getSpawnPositions(count)`, `getStormState(elapsedSec)`, `isPointInBush(x, y)`, `isPointOnIceLake(x, y)`, `resolveCircleObstacles(x, y, radius)`.
- Produces in `combatPower.ts`: `MOST_WANTED_START_SEC = 90`, `MOST_WANTED_WARN_SEC = 80`, `MOST_WANTED_TRANSFER_MARGIN = 50`, `computeCombatPower(fighter)`, `evaluateMostWanted(fighters, elapsedSec, currentMostWantedId)`.

- [ ] **Step 1: Write failing tests for map layout, storm schedule, and `01:30` Most Wanted**

Create `src/brawl/royale/sim/__tests__/combatPower.test.ts` verifying:
1. `computeCombatPower` matches exact formula `(level * 120) + (sumSkillLevels * 85) + (activeCombos.length * 350) + (kills * 150)`.
2. `evaluateMostWanted` returns `{ mostWantedId: null, warningSecLeft: 10 }` at `80s`, returns `null` at `89.9s`, and locks highest-CP alive fighter at `90.0s`.
3. Hysteresis rule: keeps current `mostWantedId` if challenger leads by `< 50 CP`, transfers immediately if challenger leads by `>= 50 CP` or if current holder dies.
4. `getStormState(elapsedSec)` returns `1360` radius before `60s`, shrinks across all phases, and reaches `0` by `285s`.
5. `getSpawnPositions(10)` spaces fighters evenly on outer ring without colliding with any obstacle.

- [ ] **Step 2: Run test to verify failure**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/combatPower.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `mapLayout.ts` and `combatPower.ts`**

Build the 5 zones (`pine_woods`, `ice_ruins`, `slip_lake`, `crystal_mine`, `core_arena`), deterministic obstacle rectangles/pillars, 12 stealth bush circles, 1 healing shrine in `slip_lake`, smooth storm interpolation, and `computeCombatPower` / `evaluateMostWanted`.

- [ ] **Step 4: Run test to verify pass**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/combatPower.test.ts`
Expected: PASS.

---

### Task 3: Combo-Aware Skill Draft Generator & Stat Derivation

**Files:**
- Create: `src/brawl/royale/sim/skills.ts`
- Test: `src/brawl/royale/sim/__tests__/skills.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `catalog.ts`.
- Produces in `skills.ts`: `generateSkillOffers(fighter, rng?)`, `applySkillChoice(fighter, skillId)`, `computeDerivedStats(fighter)`, `findPotentialComboForSkill(weaponId, skills, candidateSkillId)`.

- [ ] **Step 1: Write failing unit tests for skill drafting & combo unlock**

Create `src/brawl/royale/sim/__tests__/skills.test.ts` verifying:
1. `generateSkillOffers` returns up to 3 distinct valid offers excluding maxed (`Lv.3`) skills, guaranteeing at least 1 weapon augment + 1 passive when both pools have eligible picks.
2. Offers that complete an unactivated synergy combo carry `completesComboId` and get boosted selection probability (`2.2x`).
3. `applySkillChoice` increments skill level, updates `fighter.combos`, returns newly unlocked `RoyaleComboId[]`, and increases `fighter.cp`.
4. `computeDerivedStats` computes exact cooldown multipliers, attack speed, lifesteal, pickup radius, and slow/burn/volt values.

- [ ] **Step 2: Run test to verify failure**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/skills.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `skills.ts`**

Write clean, pure drafting, combo-completion detection, and stat calculation logic in `src/brawl/royale/sim/skills.ts`.

- [ ] **Step 4: Run test to verify pass**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/skills.test.ts`
Expected: PASS.

---

### Task 4: Tactical Bot AI & Core 60Hz Royale Simulation Engine

**Files:**
- Create: `src/brawl/royale/sim/botBrain.ts`
- Create: `src/brawl/royale/sim/engine.ts`
- Test: `src/brawl/royale/sim/__tests__/engine.test.ts`

**Interfaces:**
- Consumes: `types.ts`, `catalog.ts`, `mapLayout.ts`, `combatPower.ts`, `skills.ts`.
- Produces in `botBrain.ts`: `computeBotInput(world, bot, dt)`, `chooseBotSkillOffer(bot, offers)`.
- Produces in `engine.ts`: `createRoyaleWorld(configs, options)`, `stepRoyaleWorld(world, inputsById, dt)`, `applyPlayerSkillPick(world, fighterId, skillId)`, `buildHudSnapshot(world, localId)`, `buildMatchResult(world)`.

- [ ] **Step 1: Write failing simulation unit tests**

Create `src/brawl/royale/sim/__tests__/engine.test.ts` covering:
1. Movement + wall obstacle clamping + Frozen Lake `+18%` speed boost.
2. XP orb pickup, level-up triggering non-blocking `pendingOffers` + 10s auto-pick timeout + `+24 Max HP` & heal.
3. All 4 weapons (`frostblade`, `titan_shovel`, `frost_crossbow`, `cryo_staff`) dealing damage via Basic (`LMB`/`J`), `Q`, and `E`.
4. PvP kill drops `60%` of victim's total XP as golden Soul Orbs (`>= 90 XP`) and immediately heals killer for `+25% Max HP`.
5. Killing the `Most Wanted` fighter (after `90s`) drops `100%` XP, heals killer `+50% Max HP`, and grants `+1` immediate bonus level-up draft!
6. Synergy Combo activation (`stormblade` lightning pull on Q, `phantom_bomb` decoy detonation on dash, `R` Overdrive discharge at 100% energy).
7. Stealth bush hides normal fighter from distant outsiders, but **does NOT hide** the `Most Wanted` fighter.
8. Storm damage outside safe radius and match completion (`phase = 'matchOver'`) when `<= 1` fighter remains alive.

- [ ] **Step 2: Run test to verify failure**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/engine.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `botBrain.ts` and `engine.ts`**

Implement smart AI behavior (flee storm, farm XP clusters, attack supply chests, kite/engage based on weapon range, hunt Most Wanted when strong, pick combo-completing skills) and the complete 60Hz world step engine.

- [ ] **Step 4: Run test to verify pass**

Run: `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/engine.test.ts`
Expected: PASS.

---

### Task 5: Supabase-Free Online Protocol, Snapshot Interpolation & Room Hook

**Files:**
- Create: `src/brawl/royale/online/protocol.ts`
- Create: `src/brawl/royale/online/snapshotInterpolation.ts`
- Create: `src/brawl/royale/online/useRoyaleRoom.ts`
- Test: `src/brawl/royale/online/__tests__/protocolAndInterpolation.test.ts`

**Interfaces:**
- Consumes: `sim/types.ts`, `sim/catalog.ts`, `src/online/supabaseClient.ts`, `src/online/p2p/starTransport.ts`, `src/online/sanitize.ts`.
- Produces in `protocol.ts`: `ROYALE_MAX_HUMANS = 4`, `ROYALE_TARGET_FIGHTERS = 10`, `ROYALE_SNAPSHOT_INTERVAL_MS = 100`, `ROYALE_INPUT_INTERVAL_MS = 125`, `ROYALE_INPUT_HEARTBEAT_MS = 500`, `ROYALE_INTERPOLATION_DELAY_MS = 120`, `ROYALE_DISCONNECT_BOT_MS = 5000`, `packRoyaleSnapshot(world, tick)`, `unpackRoyaleSnapshot(payload)`, `shouldSendRoyaleInput(prev, next, elapsedMs)`.
- Produces in `snapshotInterpolation.ts`: `RoyaleSnapshotInterpolator` (`push`, `sample(nowMs)`).
- Produces in `useRoyaleRoom.ts`: `useRoyaleRoom(...)` hook managing Presence roster (animal + weapon + ready), Host election, `HostStarTransport` P2P + Supabase relay fallback, `startMatch`, `sendInput`, `sendPickSkill`, `broadcastSnapshot`.

- [ ] **Step 1: Write failing protocol & interpolation tests**

Create `src/brawl/royale/online/__tests__/protocolAndInterpolation.test.ts` verifying:
1. `packRoyaleSnapshot` -> `JSON.stringify` stays under `3.5 KB` for a busy 10-fighter world with 40 projectiles and 80 XP orbs, and `unpackRoyaleSnapshot` preserves fighter positions, HP, CP, combos, mostWantedId, storm radius, and offers.
2. `shouldSendRoyaleInput` throttles steady movement to `125ms`, sends heartbeat at `500ms` when idle, and **flushes immediately** (`0ms`) when any skill (`q`, `e`, `dash`, `overdrive`) or `pickSkillId` triggers.
3. `RoyaleSnapshotInterpolator.sample()` smoothly interpolates fighter `(x, y, aimAngle)` between `100ms` ticks without teleporting or NaN.

- [ ] **Step 2: Run test to verify failure**

Run: `node --experimental-strip-types --test src/brawl/royale/online/__tests__/protocolAndInterpolation.test.ts`
Expected: FAIL.

- [ ] **Step 3: Implement `protocol.ts`, `snapshotInterpolation.ts`, and `useRoyaleRoom.ts`**

Implement compact tuple packing, smooth interpolation, and the React room hook reusing `HostStarTransport` + Supabase Realtime channel `paws-brawl-royale:${roomCode}`.

- [ ] **Step 4: Run test to verify pass**

Run: `node --experimental-strip-types --test src/brawl/royale/online/__tests__/protocolAndInterpolation.test.ts`
Expected: PASS.

---

### Task 6: Top-Down 2.5D Canvas Renderer, Minimap Renderer & Input Bridge

**Files:**
- Create: `src/brawl/royale/render/canvasRenderer.ts`
- Create: `src/brawl/royale/render/minimapRenderer.ts`
- Create: `src/brawl/royale/render/RoyaleCanvas.tsx`

**Interfaces:**
- Consumes: `sim/types.ts`, `sim/mapLayout.ts`, `sim/catalog.ts`, `src/components/animalAvatarMeta.ts`.
- Produces:
  - `renderRoyaleFrame(ctx, state, localId, width, height, camera, nowSec)`
  - `renderRoyaleMinimap(ctx, state, localId, size)`
  - `<RoyaleCanvas ... />` handling DPR canvas sizing, 60FPS `requestAnimationFrame`, WASD/Arrow + Mouse aim + `J/Q/E/Space/R/1/2/3` hotkeys + virtual touch joystick & skill trigger bridge.

- [ ] **Step 1: Implement `minimapRenderer.ts`**

Draw the `148×148` radar showing the 5 color-tinted zones, obstacles, shrinking Blizzard Storm ring, Supply Chests (golden diamonds), local player beacon (white/cyan arrow), visible enemies within radar sight, and the **pulsing red Crown + sonar rings** for `mostWantedId` anywhere on the map.

- [ ] **Step 2: Implement `canvasRenderer.ts` (Top-down 2.5D)**

Implement rich 2.5D rendering:
- 5 themed zone grounds (Pine Woods floor, Ice Ruins tiles, reflective Frozen Lake, Ember Mine veins, octagonal Core Arena marble).
- Y-sorted depth rendering of extruded walls/pillars, snow pines, translucent stealth bushes, healing shrine ring, Supply Chests, XP Orbs & golden PvP Soul Orbs.
- Cute PAWS animals using `getAnimalAvatarTheme` with soft drop shadow, walking bob, ears/eyes, **drawn 2.5D equipped weapon** (`frostblade`, `titan_shovel`, `frost_crossbow`, `cryo_staff`) with swing/recoil animation, shield bubble, combo elemental aura, HP/level/CP plate, and **Most Wanted vertical golden-red sky-beam + crown + off-screen directional edge arrow**.
- Crisp combat VFX (360° spin slash rings, lightning chain arcs, magma fissures, ice shard bursts, frost zones, phantom decoys, hit flashes, floating damage/XP numbers, Blizzard Storm dark-icy overlay outside safe circle).

- [ ] **Step 3: Implement `RoyaleCanvas.tsx`**

Build the React wrapper driving offline simulation (or online host/guest render loop), smooth Player-Follow camera with aim look-ahead & camera shake, keyboard/mouse listeners (`WASD`, mouse aim, `LMB`/`J`, `Q`/`H`, `E`/`K`, `Space`/`Shift`, `R`/`RMB`, `1`/`2`/`3` for quick level-up), and SFX triggers (`playSfx`).

- [ ] **Step 4: Type-check render files**

Run: `npx tsc --noEmit` (confirm 0 errors in `src/brawl/royale/render/`).

---

### Task 7: Royale Lobby, In-Match HUD, Result Screen & Online Container

**Files:**
- Create: `src/brawl/royale/ui/RoyaleLobby.tsx`
- Create: `src/brawl/royale/ui/RoyaleHud.tsx`
- Create: `src/brawl/royale/ui/RoyaleResult.tsx`
- Create: `src/brawl/royale/ui/RoyaleOnlineContainer.tsx`

**Interfaces:**
- Consumes: `sim/types.ts`, `sim/catalog.ts`, `online/useRoyaleRoom.ts`, `render/RoyaleCanvas.tsx`, `render/minimapRenderer.ts`, `src/components/AnimalAvatar.tsx`.
- Produces: Complete playable UI layer for Offline & Online Weapon Royale.

- [ ] **Step 1: Implement `RoyaleLobby.tsx`**

Unified Offline + Online lobby with:
- Offline / Online (`?brawlRoom=XXXXXX`) mode switcher.
- `AnimalAvatar` character selector + **4-Weapon selector cards** showing weapon icon, role badge, and Basic / `Q` / `E` summary.
- Offline fighter count (`8 / 10 / 12`) & Bot difficulty (`Dễ / Vừa / Khó`).
- Online room creation/join, copy invite URL, max 4 humans indicator (`Supabase Free Optimized`), Host toggle `Tự bù Bot đủ 10 đấu thủ`, and Ready/Start flow.

- [ ] **Step 2: Implement `RoyaleHud.tsx`**

Full combat HUD matching the spec wireframe:
- Top-left: Live `<canvas>` Minimap (`148×148`) + Alive counter + Kill counter.
- Top-center: Match timer (`MM:SS`), Storm Phase pill, and dramatic Alert Banner (`01:20` countdown warning, `01:30` Most Wanted reveal, Combo Unlocked toast).
- Top-right: **Top 3 Combat Power** leaderboard with `<AnimalAvatar size="xs" />` + 3-line Kill Feed.
- Bottom-center:
  - **Non-blocking Level-Up Draft Bar** (3 cards with `1 / 2 / 3` badges, `⚡ HỢP KÍCH COMBO!` glow badge, 10s countdown progress bar).
  - Active Combos & Passives chip strip.
  - Player Avatar + Level + `⚡ CP` badge + HP/Shield bar + XP progress bar + **5-Slot Interactive Skill Bar** (`J/LMB`, `Q`, `E`, `Space`, `R` with Overdrive energy ring).
- Mobile/touch controls overlay (left virtual joystick + right skill triggers) on touch/narrow screens.

- [ ] **Step 3: Implement `RoyaleResult.tsx` & `RoyaleOnlineContainer.tsx`**

- `RoyaleResult.tsx`: Winner banner, full fighter rankings with `<AnimalAvatar size="sm" />`, weapon badge, Kills, Peak CP, Level, unlocked Combos, Cookies earned, and Replay/Lobby buttons.
- `RoyaleOnlineContainer.tsx`: Connects `useRoyaleRoom` to `RoyaleLobby`, `RoyaleCanvas`, `RoyaleHud`, and `RoyaleResult`.

---

### Task 8: Integrate into `BrawlScreen.tsx` & `ModeSelectScreen.tsx` + Full Verification

**Files:**
- Modify: `src/screens/BrawlScreen.tsx`
- Modify: `src/screens/ModeSelectScreen.tsx:115-139`

- [ ] **Step 1: Wire `BrawlScreen.tsx` to Weapon Royale (Option B)**

Replace the legacy 3D Arena mounting in `src/screens/BrawlScreen.tsx` with the new Offline + Online Weapon Royale flow (`RoyaleLobby`, `RoyaleCanvas`, `RoyaleHud`, `RoyaleResult`, `RoyaleOnlineContainer`), preserving `initialRoomCode`, `useProfileStore` (`selectedAnimal`, `cookies`, `settings`, `recordBrawlResult`), and `onBackToModeSelect`.

- [ ] **Step 2: Update Brawl Arena card in `ModeSelectScreen.tsx`**

Update the Brawl Arena card title/badge/description/specs in `src/screens/ModeSelectScreen.tsx` to describe **Brawl Arena: Weapon Royale** (Top-down 2.5D, 4 vũ khí, kỹ năng & combo, Truy Nã 01:30, Online 2–4 người + Bot đủ 10 đấu thủ).

- [ ] **Step 3: Run full unit test suite & build verification**

Run:
1. `node --experimental-strip-types --test src/brawl/royale/sim/__tests__/*.test.ts src/brawl/royale/online/__tests__/*.test.ts`
2. `node --experimental-strip-types --test src/brawl/sim/__tests__/*.test.ts src/brawl/online/__tests__/*.test.ts` (confirm 0 regressions in legacy Event/Coop dependencies!)
3. `npx tsc --noEmit` (confirm 0 TypeScript errors in `src/brawl/` and `src/screens/`)
4. `npx vite build` (confirm clean production bundle exit code 0)

- [ ] **Step 4: Report final results concisely in Vietnamese (no git commit/push unless explicitly requested)**
