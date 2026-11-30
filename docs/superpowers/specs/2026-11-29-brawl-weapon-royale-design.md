# PAWS Arena — Weapon Royale Design Specification

**Date:** 2026-11-29
**Status:** Draft for Review
**Integration Strategy:** Option B — Replace the standalone Brawl Arena experience (`src/screens/BrawlScreen.tsx`) with **Weapon Royale** (Top-down 2.5D Canvas PvP Battle Royale), while keeping legacy `src/brawl/` modules imported by `EventBrawlAdapter`, `useEventRoom`, `coop/`, `glass/`, and `CharacterRig3D` untouched for zero regressions.

---

## 1. Core Experience & Pillars

**Weapon Royale** transforms Brawl Arena into a fast-paced 4–5 minute **Top-down 2.5D Canvas PvP Survival Arena**:
1. **Weapon-First Identity:** Players choose an Animal + 1 of **4 distinct weapons** before the match (held visibly in 2.5D throughout the fight).
2. **Wide Tactical Map (`2800 × 2800 px`):** 5 themed zones with cover obstacles, stealth bushes, XP crystal clusters, timed Supply Chests, and a shrinking Blizzard Storm Ring.
3. **Farm or Hunt for XP:** Collect map XP orbs or eliminate other fighters to make them burst into **60% of their accumulated XP** as high-value Soul Orbs (+ immediate `+25% HP` finisher heal).
4. **Live Non-Blocking Level-Up Draft & Synergy Combos:** Leveling up slides a compact 3-card quick-draft bar above the skill bar (keys `1` / `2` / `3` or tap; never pauses PvP). Pairing matching Weapon Skills + Passives unlocks **8 Synergy Combos** with evolved VFX and an `R` Overdrive finisher.
5. **01:30 Most Wanted Reveal:** At exactly **`90.0s`** (`01:30`), the alive fighter with the highest **Combat Power (CP)** is permanently revealed across the entire map (Minimap pulsing red crown, edge-of-screen directional arrow, overhead sky-beam, stealth bushes disabled), creating high-stakes bounty hunts and comebacks.
6. **Supabase Free-Tier Safe Online Realtime:** Engineered specifically for Supabase Free's `100 msg/s` Realtime Broadcast budget: **max 4 human players** per room + host-simulated AI bots filling the arena to **10 fighters** (zero network cost for bots).

---

## 2. Supabase Free-Tier Network Budget & Architecture

### 2.1. Room Scale & Quota Math

Supabase Free Realtime Broadcast counts every broadcast sent to a channel with $H$ connected clients as $H$ messages ($1$ ingress + $H-1$ egress).

| Parameter | Value | Reasoning |
|---|---|---|
| **Max Human Players (Online)** | **4 humans** (`ROYALE_MAX_HUMANS = 4`) | Matches proven `SURVIVAL_MAX_PLAYERS = 4` stability on Supabase Free |
| **Total Arena Fighters** | **10 fighters** (default; Offline selectable `8 / 10 / 12`) | Host simulates remaining 6–9 AI bots locally at 0 extra network packets |
| **Host Simulation Rate** | `60 Hz` fixed-step (`dt` clamped to `50ms`) | Crisp hit detection, dashes, and smooth local feel |
| **Host Snapshot Broadcast** | **`10 Hz`** (`100ms` interval) | $10 \times 4 = 40\text{ msg/s}$ (with `120ms` client interpolation buffer + velocity extrapolation -> smooth 60 FPS visuals) |
| **Client Input Broadcast** | **Event-driven, capped `8 Hz` (`125ms`)**, heartbeat `2 Hz` (`500ms`), **immediate send** on `Q/E/Space/R/PickSkill` | Average ~`4.5 Hz`/non-host client -> $3 \times 4.5 \times 4 \approx 54\text{ msg/s}$ peak, **~`45–65 msg/s` typical total** (safely under `100 msg/s` ceiling) |
| **Snapshot Payload Cap** | **< 3.5 KB JSON** (tuple-packed arrays + spatial culling) | Fighters (max 10), Projectiles (max 48), XP Orbs (max 80 closest/merged), Chests (max 10), Active Zones/VFX (max 24) |
| **Disconnect Resilience** | If a client stops sending input for `5.0s`, Host converts that fighter to AI Bot takeover seamlessly until reconnect | Match never stalls on AFK/dropped tabs |

### 2.2. Host-Authoritative Online Flow

- Reuses existing `?brawlRoom=XXXXXX` URL routing in `src/App.tsx` and `BrawlScreen.tsx`.
- Channel name: `paws-brawl-royale:${roomCode}` using Supabase Realtime Presence (lobby roster + animal + selected weapon + ready state) and Broadcast (`room_config`, `match_sync`, `input`, `pick_skill`, `snapshot`).
- Host runs the pure `RoyaleEngine` (`src/brawl/royale/sim/engine.ts`), broadcasts `snapshot` every `100ms`, and broadcasts `match_sync` on phase transitions (`lobby` -> `countdown` -> `fighting` -> `matchOver`).
- Non-host clients render interpolated snapshots via `src/brawl/royale/online/snapshotInterpolation.ts` with lightweight local input-echo for responsiveness.

---

## 3. World Map & Top-Down 2.5D Canvas Specification

### 3.1. World Dimensions & 5 Tactical Zones (`2800 × 2800 px`)

Origin `(0, 0)` at top-left, center at `(1400, 1400)`, playable safe radius initially `1360 px`:

| Zone | Coordinates (Center) | Visual Theme (2.5D) | Tactical Mechanics |
|---|---|---|---|
| **A. Pine Stealth Woods** | Top-Left `(620, 620)` | Snow-dusted pine canopies, dark evergreen ground | High density of **Stealth Bushes** (8 clusters), medium XP orbs; favors ambush & ranged kiting |
| **B. Ancient Ice Ruins** | Top-Right `(2180, 620)` | Extruded stone ice pillars & broken walls | Solid **Cover Walls** blocking projectiles; spawns Medium Supply Chests |
| **C. Frozen Slip Lake** | Bottom-Left `(620, 2180)` | Glossy cyan ice tiles with specular cracks | **`+18%` move speed** on ice surface, wide open sightlines, **1 Healing Shrine** (`+12% HP/s` while standing inside, 25s cooldown) |
| **D. Ember Crystal Mine** | Bottom-Right `(2180, 2180)` | Warm amber-crimson rock ridges & glowing veins | Highest **XP Crystal density**, narrow choke corridors ideal for AoE combos |
| **E. Core Arena** | Center `(1400, 1400)` | Elevated octagonal frost marble plaza (`r = 380 px`) | Spawns **Golden Supply Chest** at `01:00` & `02:30`, high-value Big XP Crystals, final storm destination |

### 3.2. Top-Down 2.5D Visual Technique (HTML5 Canvas 2D)

- **Camera:** Smooth spring-damped Player-Follow Camera centered on local fighter (or spectated alive fighter after death) with slight aim look-ahead (`max 70 px`), DPR-scaled (`Math.min(window.devicePixelRatio, 2)`).
- **2.5D Depth Illusion:**
  - Soft elliptical drop shadows under all fighters, obstacles, chests, and orbs.
  - Extruded vertical faces (`wallHeight = 28–44 px`) on rock/ruin walls, pine trunks, and chests.
  - Strict **Y-sorted painter's algorithm** so fighters visually walk *behind* or *in front of* pillars, trees, and bushes.
  - Cute PAWS animals rendered using `getAnimalAvatarTheme(animal)` palette with bobbing walk cycle, directional ears/eyes, **equipped 2.5D weapon held in hand** with swing/recoil animation, and glowing elemental aura rings when Combos activate.
- **Stealth Bushes:** Translucent canopy when the local player is inside; enemy fighters inside a bush become invisible to outsiders unless: (a) within `95 px` proximity, (b) attacking/taking damage (revealed for `1.2s`), or (c) marked **Most Wanted (👑)**.

### 3.3. Blizzard Storm Ring Schedule (4–5 Minute Match)

| Phase | Time Window | Safe Radius | Damage/sec Outside | Key Event |
|---|---|---|---|---|
| **Phase 1: Early Farm** | `0:00 – 1:00` | `1360 px` (full map) | `0` | Fighters spawn evenly on outer ring (`r = 1080 px`); farm XP & Lv.2–3 |
| **Phase 2: First Shrink** | `1:00 – 1:30` | `1360 → 920 px` | `8 HP/s` | Golden Chest opens in Core Arena; `01:20` 10-second Most Wanted warning |
| **Phase 3: Most Wanted** | `1:30 – 2:45` | `920 → 560 px` | `14 HP/s` | **`01:30` Top 1 CP Revealed!** Bounty hunts & Synergy Combos peak |
| **Phase 4: Endgame** | `2:45 – 3:50` | `560 → 260 px` | `22 HP/s` | Forced multi-way clashes inside Core Arena |
| **Sudden Death** | `3:50 – 4:45` | `260 → 0 px` | `35 HP/s` | Final showdown; guaranteed match conclusion < 5:00 |

---

## 4. Weapons Catalog (4 Classes)

Each fighter starts with `Base HP = 260`, `Move Speed = 250 px/s`, `Dash (Space)` (`2.6s` CD, `175 px` distance, `0.20s` brief dodge window).

| Weapon ID | Name | Role | Basic Attack (`LMB` / `J`) | Skill 1 (`Q` / `H`) | Skill 2 (`E` / `K`) |
|---|---|---|---|---|---|
| `frostblade` | **Kiếm Băng** | Agile Melee Assassin | 3-hit fast slash arc (`r=86px`, `0.34s` CD, `26/28/38` dmg) | **Xoáy Bão Kiếm** (`4.5s` CD): 360° spin for `0.8s` (`r=115px`), deals `5 × 22` dmg while moving at 85% speed | **Lướt Trảm** (`5.5s` CD): Dash-slash `230px` forward, `54` dmg + slows `20%` for `1.2s` |
| `titan_shovel` | **Đại Búa Xẻng** | Heavy Bruiser / CC | Wide heavy cleave (`r=96px`, `0.55s` CD, `44` dmg + knockback) | **Đập Địa Chấn** (`5.5s` CD): Leap-slam (`r=130px`), `68` dmg + **Stun `0.85s`** | **Hất Tung Bão Tuyết** (`5.0s` CD): Cone scoop (`r=135px`), `56` dmg + heavy knockback |
| `frost_crossbow` | **Nỏ Kẹo Băng** | Marksman / Kiter | Crisp frost bolt (`speed=820`, `range=460px`, `0.38s` CD, `30` dmg) | **Mưa Tên Tách Tia** (`4.2s` CD): Fan volley of `3` bolts (`+1` per skill level), `26` dmg each | **Mũi Tên Xuyên Thấu** (`6.0s` CD): Fast piercing rail-bolt (`range=620px`), passes through walls & enemies for `76` dmg |
| `cryo_staff` | **Trượng Bão Tuyết** | Control Mage / AoE | Splash snowball (`speed=620`, `range=420px`, `0.48s` CD, `32` AoE `r=52px`) | **Vòng Băng Giam Cầm** (`6.0s` CD): Casts freezing zone (`r=125px`, `3.2s` duration), `24 dmg/s` + `32%` slow | **Cầu Năng Lượng** (`5.5s` CD): Slow moving orb (`r=75px`) pulling enemies gently inward then detonating for `64` dmg |

---

## 5. XP, Level-Up System, Skills & 8 Synergy Combos

### 5.1. XP Curve & PvP Loot Drops

- **Max Level:** `12` (each level grants `+24 Max HP`, `+24 instant heal`, and 1 Skill Draft pick).
- **XP Required per Level:** `Lv.1→2: 80`, `Lv.2→3: 120`, `Lv.3→4: 170`, `Lv.4→5: 230`, `Lv.5→6: 300`, `Lv.6→7: 380`, `Lv.7→8: 470`, `Lv.8→9: 570`, `Lv.9→10: 680`, `Lv.10→11: 800`, `Lv.11→12: 940`.
- **Map XP Sources:** Small Orb (`+18 XP`), Medium Orb (`+40 XP`), Big Crystal (`+90 XP`), Supply Chest (`+180 XP` burst + `+30% HP` pickup).
- **PvP Elimination Drop:** Eliminated fighter drops `Math.max(90, Math.round(victimTotalXp * 0.60))` split into 5–8 golden Soul Orbs around their death position. Killer gets immediate `+25% Max HP` heal.

### 5.2. Skill Pool (Max Level 3 Each)

**Group A — Weapon Augments (4 skills, tailored dynamically to player's weapon):**
1. `weapon_skill1_up` (**Cường Hóa Chiêu Q**): `+22%` damage, `+15%` radius/bolts, `-12%` cooldown per level.
2. `weapon_skill2_up` (**Cường Hóa Chiêu E**): `+24%` damage, `+18%` CC/pierce/range, `-12%` cooldown per level.
3. `weapon_tempo` (**Lưỡi Vũ Khí Bén**): `+16%` attack speed and `+12%` basic attack range per level.
4. `weapon_resonance` (**Cộng Hưởng Đòn 3**): Every 3rd basic attack unleashes a mini elemental shockwave (`+35/55/75` bonus dmg).

**Group B — Universal Passives (8 skills):**
1. `passive_frost` (**❄️ Hàn Băng**): Hits slow `18%/26%/34%`; 4 stacks freeze target for `0.75s`.
2. `passive_volt` (**⚡ Lôi Điện**): Skills chain lightning to `2/3/4` nearby enemies (`22/34/48` dmg).
3. `passive_blaze` (**🔥 Hỏa Nổ**): Hits burn (`10/16/22 dmg/s` for 3s); burning enemies explode on death (`70` AoE dmg).
4. `passive_vamp` (**🩸 Huyết Cuồng**): `10%/15%/20%` omnivamp lifesteal; below 40% HP gain `+25%` attack speed.
5. `passive_phantom` (**👻 Ảo Ảnh**): Dash distance `+25%/+38%/+50%`, `-15%` dash CD, brief stealth shimmer `0.6s`.
6. `passive_aegis` (**🛡️ Giáp Tinh Thể**): Regenerates shield (`16%/22%/28% Max HP`) every `12s` out of damage.
7. `passive_magnet` (**🧲 Nam Châm XP**): `+65%/+110%/+160%` XP pickup radius and `+20%/+35%/+50%` bonus XP gained.
8. `passive_hunter` (**🎯 Thợ Săn Lực Chiến**): `+16%/+24%/+32%` bonus damage against fighters with higher CP than you.

### 5.3. Synergy Combo Engine (8 Evolved Combos)

Automatically unlocks the instant a player owns both prerequisite skills (`Lv >= 1`). Unlocks/charges the **`R` Overdrive Skill** (charged to `100%` by dealing damage & collecting XP) and immediately upgrades passive/active VFX:

| Combo ID | Name | Recipe | Evolved Effect + `R` Overdrive | Bonus CP |
|---|---|---|---|---|
| `stormblade` | **⚡ Bão Sấm Kiếm** | `frostblade` (`weapon_skill1_up`) + `passive_volt` | `Q` Spin pulls nearby enemies & calls 4 lightning bolts; `R` triggers Super Cyclone (1.6s, 2x lightning) | `+350` |
| `magma_quake` | **🌋 Địa Chấn Dung Nham** | `titan_shovel` (`weapon_skill1_up`) + `passive_blaze` | `Q` Slam spawns 3 fiery ground fissures that erupt after 0.5s; `R` unleashes 360° Magma Nova | `+350` |
| `glacial_volley` | **❄️ Mưa Đinh Băng** | `frost_crossbow` (`weapon_skill1_up`) + `passive_frost` | `Q` bolts shatter into 3 piercing ice shards on hit; `R` fires 9-bolt Glacial Barrage freezing targets | `+350` |
| `magnetic_storm` | **🌪️ Bão Từ Trường** | `cryo_staff` (`weapon_skill1_up`) + `passive_volt` | `Q` Frost Zone zaps enemies every `0.4s` & silences dashes; `R` drops Giant Storm Vortex | `+350` |
| `phantom_bomb` | **👤 Phân Thân Bộc Phá** | `passive_phantom` + `passive_blaze` | Every Dash leaves a decoy that detonates after `1.3s` (`75` dmg + `0.7s` stun); `R` triple-blink decoy burst | `+320` |
| `immortal_fury` | **🩸 Chiến Thần Bất Diệt** | `passive_vamp` + `passive_aegis` | Shield break blasts knockback wave + grants 3s `2x` lifesteal; `R` instant mega-shield + berserk | `+320` |
| `mist_assassin` | **💨 Lưỡi Kiếm Sương Mù** | `weapon_skill2_up` + `passive_phantom` | Hitting with `E` refunds `50%` CD & grants `1s` burst speed; `R` resets all basic skill CDs + empowered strike | `+350` |
| `king_slayer` | **👑 Sát Thủ Săn Vua** | `passive_hunter` + `passive_frost` | `+35%` bonus damage vs. **Most Wanted** + `45%` heavy cripple slow; `R` homing Execution Mark | `+320` |

### 5.4. Smart Draft Weighting

When offering 3 cards on level-up:
- Guarantees at least **1 Weapon Augment** and **1 Universal Passive** (when available).
- Boosts offer weight by `2.2x` for any skill that **completes a Synergy Combo** with an already-owned skill, tagging the card visibly with **`⚡ HỢP KÍCH COMBO!`**.

---

## 6. Combat Power (CP) & `01:30` Most Wanted System

### 6.1. Formula

$$\text{CP} = (\text{Level} \times 120) + (\text{SumOfSkillLevels} \times 85) + (\text{ActiveComboCount} \times 350) + (\text{Kills} \times 150)$$

### 6.2. `01:30` (`90.0s`) Reveal Lifecycle

1. **`80.0s` (`01:20`):** Top banner countdown: `⚠️ Sắp lộ diện Kẻ Mạnh Nhất sau 10s...`
2. **`90.0s` (`01:30`):** Alive fighter with highest `CP` becomes `mostWantedId` (ties broken by Kills, then total XP).
3. **Global Reveal Effects:**
   - **Minimap:** Pulsing crimson Crown icon (`👑`) + animated sonar ring updated in real time.
   - **Canvas World:** Golden-crimson vertical beacon beam above fighter + glowing crown above nameplate + stealth bush invisibility disabled.
   - **Off-screen Indicator:** Directional red arrow anchored to viewport edge showing distance in meters to the Most Wanted fighter.
4. **Risk vs. Reward Balance:**
   - **Most Wanted Buff:** `+15%` faster `R` Overdrive charge + `+10%` out-of-combat move speed.
   - **Bounty Jackpot (for Killer):** Killing Most Wanted drops **100% of their XP** (instead of 60%), restores **+50% Max HP**, and grants **+1 instant bonus Level-Up Draft**!
5. **Crown Transfer:** Transfers immediately on elimination, OR if another alive fighter exceeds the current Most Wanted's CP by `>= 50` (hysteresis prevents rapid flickering).

---

## 7. UI & Controls Specification

### 7.1. Screens

1. **Setup / Online Lobby (`RoyaleLobby.tsx`):**
   - Toggle **Chơi Offline (Với Bot)** vs **Phòng Online (`?brawlRoom=XXXXXX`)**.
   - **Animal Picker** (`AnimalAvatar` grid) + **4-Weapon Selector** (card with stats & skill preview).
   - Offline settings: Fighter count (`8 / 10 / 12`), Bot Difficulty (`Dễ / Vừa / Khó`).
   - Online Lobby (max 4 humans): Room code copy/share link, Ready button, Host option `Tự bù Bot cho đủ 10 đấu thủ`.
2. **In-Match HUD (`RoyaleHud.tsx`):**
   - **Top-Left:** `148×148` Canvas Minimap (zones, storm ring, chests, allies/self, pulsing red `👑` Most Wanted) + `Còn sống: X/10` + `Kill: Y`.
   - **Top-Center:** Match Timer (`MM:SS`), Storm Phase indicator, and dynamic Alert Banner (01:20 warning, 01:30 Most Wanted reveal, Combo Unlocked toast).
   - **Top-Right:** Live **Top 3 Combat Power** leaderboard with `AnimalAvatar` + compact 3-line Kill Feed (auto-expires 3.5s).
   - **Bottom-Center:**
     - **Non-blocking Level-Up Draft Bar** (3 compact interactive cards `1 / 2 / 3`, 10s countdown, `⚡ HỢP KÍCH COMBO!` badge) positioned just above the skill bar.
     - **Active Combos & Passive Chips** row.
     - **Player Status + 5-Slot Skill Bar:** Avatar + Level + `⚡ CP` badge + HP & Shield bar + XP bar + `[J/LMB Đánh]` `[Q/H Chiêu 1]` `[E/K Chiêu 2]` `[Space Lướt]` `[R/RMB Hợp Kích]`.
   - **Touch / Mobile Controls:** Left virtual movement joystick (auto-shown on coarse pointer or narrow viewport) + right ergonomic arc for the 5 skill buttons + auto-aim assist toward nearest visible target in range when using touch/keyboard-only.
3. **Result Screen (`RoyaleResult.tsx`):**
   - Final placement (`#1 VÔ ĐỊCH` .. `#10`), Total Kills, Peak CP, Final Level, Activated Combos showcase, Cookies reward breakdown, and `Chơi Lại` / `Về Phòng Chờ` buttons.

---

## 8. File & Module Architecture (`src/brawl/royale/`)

Cleanly isolated from legacy `src/brawl/` files needed by Event/Coop/Glass:

```text
src/brawl/royale/
├── sim/
│   ├── types.ts              # All simulation types, weapon/skill/combo IDs, HUD & snapshot structs
│   ├── catalog.ts            # 4 Weapons, 4 Weapon Augments, 8 Passives, 8 Synergy Combos, XP curve
│   ├── mapLayout.ts          # 2800x2800 zones, obstacles, stealth bushes, healing shrine, storm schedule
│   ├── combatPower.ts        # CP calculation, 01:30 Most Wanted selection & hysteresis transfer
│   ├── skills.ts             # Level-up draft generator (combo-aware weights) & stat aggregation
│   ├── botBrain.ts           # Tactical AI: farm XP, contest chests, dodge storm, hunt Most Wanted
│   ├── engine.ts             # Pure deterministic 60Hz world step (movement, attacks, skills, combos, loot)
│   └── __tests__/            # Comprehensive node:test suites for catalog, CP/MostWanted, skills/combos, engine
├── online/
│   ├── protocol.ts           # Compact tuple wire codecs (<3.5KB), Supabase-free rate limits (10Hz/8Hz)
│   ├── snapshotInterpolation.ts # 120ms buffered interpolation + extrapolation for 60FPS remote rendering
│   ├── useRoyaleRoom.ts      # Supabase Presence & Broadcast hook (max 4 humans + bot takeover)
│   └── __tests__/            # Wire codec roundtrip & interpolation unit tests
├── render/
│   ├── canvasRenderer.ts     # Top-down 2.5D Canvas renderer (zones, Y-sorted obstacles, animals+weapons, VFX)
│   ├── minimapRenderer.ts    # Lightweight 148x148 radar renderer
│   └── RoyaleCanvas.tsx      # React wrapper: DPR sizing, RAF loop, keyboard/mouse/touch input bridge
└── ui/
    ├── RoyaleLobby.tsx       # Unified Offline + Online lobby with Animal + Weapon picker
    ├── RoyaleHud.tsx         # Full HUD: Minimap, Top CP, Kill Feed, Non-blocking Level-Up bar, 5-slot Skill Bar
    ├── RoyaleResult.tsx      # Victory/Elimination scoreboard with Combo badges & Cookie rewards
    └── RoyaleOnlineContainer.tsx # Orchestrates online room host/client lifecycle
```

**Integration Touchpoints (Minimal Diff Outside `src/brawl/royale/`):**
- `src/screens/BrawlScreen.tsx`: Replace legacy Arena mounting with `RoyaleLobby` / `RoyaleCanvas` / `RoyaleHud` / `RoyaleResult` / `RoyaleOnlineContainer` while keeping `initialRoomCode` (`?brawlRoom=`) and `recordBrawlResult` Cookie rewards working seamlessly.
- `src/screens/ModeSelectScreen.tsx`: Update Brawl Arena card description/badge to reflect **Weapon Royale (Sinh Tồn Vũ Khí & Combo)**.

---

## 9. Verification & Testing Plan

1. **Pure Unit Tests (`node --experimental-strip-types --test`):**
   - `catalog & skills`: Verify all 8 synergy combos unlock cleanly, draft weighting boosts combo completers, max level caps respected.
   - `combatPower & mostWanted`: Verify CP formula, zero reveal before `90.0s`, exact reveal at `90.0s`, 50-CP hysteresis transfer, and Bounty Jackpot (100% XP + bonus level-up) on killing Most Wanted.
   - `engine`: Verify movement/wall collision, stealth bush visibility vs Most Wanted override, all 4 weapons + Q/E/R skills, PvP 60% XP drop + 25% finisher heal, storm damage, and match winner detection.
   - `online protocol & interpolation`: Verify packed snapshot payload stays compact, roundtrip encode/decode fidelity, and smooth interpolation across 10Hz ticks.
2. **Type Check & Production Build:**
   - Verify 0 TypeScript errors in `src/brawl/` and `src/screens/BrawlScreen.tsx`, plus clean `npx vite build`.
3. **Interactive Verification:**
   - Test offline match flow (weapon selection, XP farming, level-up `1/2/3` without blocking, synergy combo trigger, `01:30` Most Wanted beacon & minimap radar, victory screen) and online lobby room creation/URL join.
