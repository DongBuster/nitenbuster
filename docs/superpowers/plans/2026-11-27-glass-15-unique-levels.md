# Glass Carry 15 Unique Levels + Abstract Map/Level Visuals Plan

> **For agentic workers:** Implement task-by-task with strict TDD and verification before moving to the next task. Do NOT run `git commit` or `git push`.

**Goal:** Redesign all 15 Glass Carry courses (`3 Map Packs × 5 Levels`), add 15 distinct per-level atmosphere/time-of-day themes, upgrade camera lateral tracking and dynamic 3D anchoring, and add abstract Map biome banners + data-driven Level route blueprints to `GlassLobby.tsx`.

**Architecture:** Preserve deterministic `physics.ts`, online Supabase protocol, and all persisted `coopLevelRecords` keys untouched. Add optional `biome` on `GlassMapTheme` so 15 unique level themes keep their biome textures/props while varying lighting/sky/palette per level. Extract pure `levelBlueprintModel.ts` to project any `CourseDef` cleanly into SVG primitives rendered inside `CoopLobbyArt.tsx` and mounted in `GlassLobby.tsx`.

**Tech Stack:** React 19, TypeScript 5.8 strict, Three.js / `@react-three/fiber` v9, Node v24 built-in `node --test --experimental-strip-types`, Vite 6.

**Spec:** [2026-11-27-glass-15-unique-levels-design.md](file:///d:/Codes/LandingPageFunny/paws-game/docs/superpowers/specs/2026-11-27-glass-15-unique-levels-design.md)

## Global Constraints
- No new npm packages.
- Keep `coopLevelRecords` keys (`cabin_bridge:1`..`candy_factory:5`) 100% backward compatible so existing saved player stars remain intact.
- Do NOT modify `src/survival/`, `src/engine/`, or `src/brawl/`.
- Pure TS files imported by Node test runner MUST keep `.ts` extensions on relative imports.
- Strictly NO `git commit`, `git push`, `git tag`, or deploy commands without explicit user confirmation.

---

### Task 1: Theme Biome Support (`types.ts`), Lateral Camera Tracking (`GlassCamera.tsx`) & Scene Keying (`GlassScene.tsx`)

**Files:**
- Modify: `src/glass/sim/types.ts`
- Modify: `src/glass/render/GlassCamera.tsx`
- Modify: `src/glass/render/GlassScene.tsx`

- [ ] **Step 1:** Export `GlassBiomeId = 'cabin_bridge' | 'sky_scaffold' | 'candy_factory'` in `src/glass/sim/types.ts`, change `GlassMapTheme.id` to `string` and add `readonly biome?: GlassBiomeId;`.
- [ ] **Step 2:** Update `GlassCamera.tsx` horizontal tracking (`midX * 0.88`, `lookAt.x = midX * 0.94`) and smooth `spanZoom` up to `5.5` so split twin-rails and wide S/L turns stay framed.
- [ ] **Step 3:** Run `npx tsc --noEmit` and confirm 0 errors.

---

### Task 2: Contour-Aware 3D Course Rendering (`GlassCourseMesh.tsx`)

**Files:**
- Modify: `src/glass/render/GlassCourseMesh.tsx`

- [ ] **Step 1:** Resolve `biome = resolveThemeBiome(theme)` in `GlassCourseMesh.tsx` and pass `biome` into textures, barrier colors, pendulums, and `SideSceneryProp`.
- [ ] **Step 2:** Add `getUnderlyingDeckTopY(platforms, cx, cz, maxY)` so `lowGap`, `highWall`, `moveAxis: 'y'` target strips, and `Pendulum` gantry legs sit flush on elevated decks (`y > 0`).
- [ ] **Step 3:** Support sideways `90°` rotated barriers (`d > w`) in `BarrierVisual` by aligning posts along `Z` (`cz ± (d * 0.5 - 0.12)`).
- [ ] **Step 4:** Anchor Checkpoint Arches, Finish Arch, and `sidePropPositions` dynamically to curved/split platform footprints along `z`.
- [ ] **Step 5:** Run `npx tsc --noEmit` and verify 0 errors.

---

### Task 3: 15 Distinct Level Themes, 15 Signature Courses (`levels.ts`), Metadata Sync (`registry.ts`) & TDD Tests (`levels.test.ts`)

**Files:**
- Modify: `src/glass/sim/__tests__/levels.test.ts`
- Modify: `src/glass/sim/levels.ts`
- Modify: `src/coop/maps/registry.ts`

- [ ] **Step 1:** Add invariants to `src/glass/sim/__tests__/levels.test.ts` testing 15 unique color themes (`skyHex|fogHex|deckPrimaryHex`), structural variety (Twin-Rail abysses, lateral `|x| >= 7`, vertical climb `topY >= 3.4`, `axis: 'z'` ferries, `moveAxis: 'x'` gates, counter-directional conveyors, split vertical elevators `< 1.4m` ΔY), checkpoint spawn containment at `t = 0`, and `registry.ts` sync.
- [ ] **Step 2:** Run `node --experimental-strip-types --test src/glass/sim/__tests__/levels.test.ts` to verify failure against old straight courses.
- [ ] **Step 3:** Write `GLASS_LEVEL_THEMES` + 15 Signature Courses (`CABIN_1..5`, `SKY_1..5`, `CANDY_1..5`) in `src/glass/sim/levels.ts` while preserving `GLASS_MAP_THEMES` backward-compatible exports; update level titles/`finishZ`/`stageCount`/par thresholds in `src/coop/maps/registry.ts`.
- [ ] **Step 4:** Run `levels.test.ts`, `registry.test.ts`, `physics.test.ts`, `profileStore.test.ts` and confirm 100% pass.

---

### Task 4: Abstract Map Art & Live `CourseDef` Blueprint SVG (`levelBlueprintModel.ts`, `CoopLobbyArt.tsx`, `GlassLobby.tsx`)

**Files:**
- Create: `src/glass/ui/levelBlueprintModel.ts`
- Create: `src/glass/ui/__tests__/levelBlueprintModel.test.ts`
- Create: `src/glass/ui/CoopLobbyArt.tsx`
- Modify: `src/glass/ui/GlassLobby.tsx`

- [ ] **Step 1:** Build pure `projectCourseToBlueprint(course: CourseDef, width?: number, height?: number)` in `src/glass/ui/levelBlueprintModel.ts` projecting static platforms, conveyors, fragile tiles, elevated tiers, moving platform rails (`x/y/z`), barriers (`highWall`/`lowGap`/sliding/tilt), pendulums, spinners, wind zones, start player markers, and finish line into normalized `(x, y, w, h)` SVG coordinates inside `[0, width] × [0, height]` (bottom start → top finish `+Z`, left `-X` → right `+X`).
- [ ] **Step 2:** Write unit tests in `src/glass/ui/__tests__/levelBlueprintModel.test.ts` verifying finite coordinates inside `viewBox` bounds across all 15 Glass courses plus empty-platform fallback edge case.
- [ ] **Step 3:** Create `src/glass/ui/CoopLobbyArt.tsx` exporting:
  - `CoopMapAbstractArt` (6 stylized vector biome illustrations: `cabin_bridge`, `sky_scaffold`, `candy_factory`, `glacier_river`, `lantern_peaks`, `frost_mine`)
  - `CoopLevelBlueprintArt` (renders `projectCourseToBlueprint` over each level's own `theme` sky/fog gradient for `glass_carry`, plus crisp action-specific route schematics for `raft_rapids`, `rope_tether`, `minecart_rails` and muted silhouettes for `comingSoon`).
- [ ] **Step 4:** Integrate `CoopMapAbstractArt` into Tier 2 (`CHỌN MAP`) cards and `CoopLevelBlueprintArt` into Tier 3 (`CHỌN MÀN 1–5`) cards inside `src/glass/ui/GlassLobby.tsx`, keeping the layout compact and accessible (`aria-hidden="true"` on decorative SVGs, readable contrast, clear locked & comingSoon overlays).

---

### Task 5: Full Automated Verification, Production Build & Browser Visual Audit

- [ ] **Step 1:** Run full test suite (`node --experimental-strip-types --test src/**/*.test.ts`).
- [ ] **Step 2:** Run `npm run build` (`tsc --noEmit && vite build`) and confirm exit code `0`.
- [ ] **Step 3:** Start Vite dev server, inspect `GlassLobby` live across all 3 Glass Map Packs (`Cầu Gỗ Cabin`, `Công Trường`, `Xưởng Kẹo`) and other 3 Actions, inspect screenshots for visual quality, overlap, and `0` console/page errors, then cleanly stop the dev server.
