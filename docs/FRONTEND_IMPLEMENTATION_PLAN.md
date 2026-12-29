# Block Front End Implementation Plan

**Status:** Planning only — no front-end implementation beyond the current
level catalogue/metadata, repeatable level load/unload and the front-end
state machine/main menu steps have been done. Bill's answers to the §10 decisions were recorded on
24 December 2026.
**Date:** 23 December 2026, updated 24 December 2026
**Branch workflow:** Work on `development`; promote to protected `master`
only by pull request when Bill asks. Cloudflare Pages deployment is unchanged.

## 1. Intended player flow

```text
Loading splash
  -> Title screen (arcade splash, waits for Enter/tap)
  -> Main menu
       PLAY <selected level id>   e.g. PLAY E1
       LEVEL SELECT
       ACHIEVEMENTS
       OPTIONS
  -> Level intro screen (handwritten per level; tutorial objective)
  -> Game
  -> Completion / game over
  -> Main menu (with selected level, unlocks, records and achievements updated)
```

Future attract mode, not in this work:

```text
Title screen idle for 30 seconds (title only for now, not main menu)
  -> Attract mode (demo gameplay / recorded input / scripted camera)
  -> Any deliberate input returns to title or main menu
```

The front end should be DOM/CSS over the existing canvas, in the current
visual identity: black/white arcade title, bold uppercase menu items,
high-contrast panels, build badge retained. No framework, router, backend or
new dependency is needed.

## 2. What exists now (inspected, not assumed)

### Loading and startup

- `public/index.html` contains the Carter Computing Company loading splash
  before Three.js, Ammo.js and the game module. An inline script starts the
  four-second minimum-display timer and catches early script failures.
- `public/js/loadingScreen.js` exports `hideLoadingScreenWhenReady()` and
  `showLoadingError()`. The splash hides only after initialisation resolves
  and the minimum timer elapses.
- `public/js/code.js` is the composition root and main loop:
  - imports and constructs most singletons at module load;
  - `htmlSetup.addHtml()` and `cssSetup.addCss()` run immediately;
  - `initialiseGame()` wraps Ammo in a native Promise (important: do not
    simplify to `await Ammo()`; Ammo's module is thenable);
  - `start()` creates the physics world, skybox, level graphics/physics,
    player graphics/physics, calls `resetLevel(false)`, renders one frame;
  - only after the splash is revealed does it call `startRenderLoop()`,
    `keyPresses.process()` and `eventHandlers.setup()`, so input during the
    splash cannot start the game unseen;
  - `renderFrame()` owns completion navigation, `startRequested`, timer,
    physics stepping, scoring outcomes, notifications/combo displays,
    camera, `updateMessageArea()` and rendering.

Implication: the front end can appear after the existing splash with no
change to loading. Do not move input registration earlier.

### Current title / pre-game state

- There is no separate title-screen module. The title screen is the
  `preGame` case of `writePlayerArea(state)` in `public/js/htmlSetup.js`,
  rendered into `#messageArea` with the `titleScreen` CSS class in
  `public/css/game.css`.
- `updateMessageArea()` in `public/js/code.js` chooses exactly one of
  `preGame`, `levelComplete` or `gameOver`, hides touch controls on title
  and completion screens, and caches the displayed state in
  `displayedMessageState` so DOM is only rewritten on change. Completion
  state includes screen number and `recordsVersion` to force refresh.
- `resetLevel(startImmediately)` in `code.js` sets `gameState.preGame`,
  `gameRunning`, `phase` (`preGame`/`playing`), score, timer, scoring,
  checkpoints, records for the level, player spawn, awards, rotations,
  notifications and camera.
- Starting is via the `gameState.startRequested` flag consumed in
  `renderFrame()`, which calls `resetLevel(true)`.
- Input in `public/js/eventHandlers.js`:
  - Enter when not running requests start;
  - clicking/tapping `#messageArea` when not running and not level-complete
    requests start;
  - Space when not running is deliberately ignored (Space is thrust);
  - joystick and THRUST no longer request start;
  - R restarts only while running;
  - completion screens use Enter/Space = next/end, Escape/Backspace = back,
    plus Back/Next/End buttons from `populateMessageArea()`.
- `public/js/keyPresses.js` is a second keydown listener for F debug,
  G/H/J pause-step and T camera-follow toggle. It ignores form controls and
  repeats, but it does not know about front-end screens. Menu keyboard
  handling must be coordinated with it (e.g. T/F/G should not act behind
  menus, or should be explicitly allowed).

Implication: keep `startRequested` as the final "launch selected level"
signal, but add explicit front-end phases before it. The title screen
becomes one front-end screen rather than a synonym for `preGame`.

### Game state

- `public/js/gameState.js` is a mutable singleton with booleans
  (`preGame`, `gameRunning`, `levelComplete`, `gameOver`, `debug`,
  `pausePhysics`, `startRequested`), numeric `level: 1`, score/timer fields
  and FPS history. Several fields used elsewhere (`phase`, `paused`,
  `completionScreen`, `finalBreakdown`, `record`, `recordsVersion`, etc.)
  are added dynamically in `code.js`/`htmlSetup.js` and are not declared in
  `gameState.js`.
- There is no front-end state, selected-level id, menu focus, progression,
  achievements or settings state.

Implication: add declared front-end fields to `gameState.js` (or a small
`frontendState` object imported by `code.js`, `htmlSetup.js` and
`eventHandlers.js`). Avoid scattering more undeclared fields.

### Levels

- `public/js/levels.js` contains exactly one level object, `levelOne`:
  `number: 1`, `name: 'First Steps'`, `mode: 'goal'`, `version: 2`,
  `timeLimitSeconds: 75`, `fallPenaltyPercent: 10`, `spawn`, and 12 blocks
  with stable block ids, position, size, `top`, type and optional rotation.
- `levels.getLevel(level)` switches on numeric level and silently returns
  `levelOne` for every unknown value. `eMapNameForLevel()` /
  `eMapFormatForLevel()` map numeric levels 1/2/3 to arid/wood/space
  environment textures; levels 2 and 3 do not exist as playable levels.
- `validateLevel()` in `public/js/records.js` normalises only `mode`
  (`goal`/`trick`), `version`, `timeLimitSeconds` and
  `fallPenaltyPercent`. Unknown modes become `goal`. There is no validation
  of id, difficulty, type, description, objective, spawn, blocks, unlocks or
  environment.
- Level geometry/physics are built once in `start()`:
  `newGround.createLevelGraphics()`, `addToScene()`,
  `createLevelPhysics()`, `addToPhysics()` in `public/js/newGround.js`.
  `newGround` is a singleton holding one `levelGroup` and one
  `levelBlocks` array. It has checkpoint visual reset and runtime block
  lookup, but **no unload/dispose/rebuild function**: Three.js geometries,
  materials, textures, Ammo bodies, shapes, motion states and construction
  info are not removed or destroyed.
- `newGround.createLevelGraphics()` reads `levels.getLevel(gameState.level)`
  directly and `getEnvironmentMap(gameState.level)` from
  `public/js/environmentMap.js`, which caches one cubemap by numeric level.
- `public/js/skybox.js` builds its mesh/materials at module load for
  `gameState.level`; `setTexturesForLevel()` creates a new mesh but does not
  add it to the scene, dispose the old one, or get called anywhere.
- Player graphics/physics are also created once in `start()`;
  `resetLevel()` only resets the player to `level.spawn`.
- Checkpoints are rebuilt per reset: `createCheckpointTracker(level, ...)`
  in `public/js/checkpoints.js`, called from `resetLevel()`. Checkpoint
  trigger volumes derive from blocks of type `checkpoint`/`finish`.
- HUD level display in `populatePlayerHud()` (`htmlSetup.js`) shows
  `gameState.level` once at setup; `hud.js` updates score/time/thrust, not
  level identity.

**This is the main architectural constraint.** A menu can select a level id
immediately, but actually playing a different level requires a repeatable
level load/unload path. That work must be explicit and tested; it is also
the known future engine work already noted in the gameplay implementation
plan, and it overlaps the suspected memory-leak known issue. Do not build a
parallel level system beside `levels.js`; extend it.

### Scoring, completion and records

- `public/js/scoring.js` is independent of DOM/Ammo. `createScoringState()`
  handles banked session score, unbanked combo, multiplier, fall penalty and
  `finalise({mode, successful, ...})`. Finalisation currently understands
  only `goal` and `trick`; anything else becomes `goal`.
- `finishLevel()` and `timeOut()` in `code.js` build the final breakdown,
  update records immediately, pause physics, set `phase`/`levelComplete` or
  `gameOver`, and stop the player.
- Completion UI is the `levelComplete` case of `writePlayerArea()`:
  three screens (session-score breakdown, bonus, total score + records
  table), Back bottom-left, Next/End bottom-right, input guards against
  click-through. End currently calls `resetLevel(false)`, i.e. back to the
  title/pre-game state.
- `public/js/records.js` `createRecordStore(storage)` stores per-level,
  per-version records in localStorage under
  `block.records.level<number>.v<version>`: highest final/total score,
  fastest goal time, best banked combo points/actions/multiplier.
  `loadAnyVersion()` falls back to older versions and marks `oldBuild`.
  `update()` only records counted results. `clearAll()` removes only
  `block.records.*` keys and is used by the debug Reset high scores button.
- Records have no completion flag as such. A counted goal record implies
  completion; a counted trick record implies the trick timer finalised.
  There is no unlock/progression store, achievement store or settings store.
- Player-facing text is in `public/js/strings.js` via `t(key, values)`;
  debug text stays hard-coded en-GB. Front-end text should follow the same
  rule, with separate desktop/mobile strings where they differ.

Implication: reuse `recordStore` for high score / best time in level
select. Add separate small stores for progression, achievements and
settings rather than overloading records. Preserve existing
`block.records.level1.v2` data when First Steps gains a front-end id.

### Settings and debug controls

- There are **no persisted player settings** today.
- `public/js/gameConfig.js` holds build identity, window/camera/physics,
  scoring/rotation/awards/checkpoints/notifications/respawn tuning, tile and
  player thrust/movement/dimensions.
- Debug Tuning in `populateThrustControls()` / `populateTuningControls()`
  (`htmlSetup.js`) mutates `gameConfig` live: thrust values, combo window,
  combo-finished display, stable-landing thresholds, fall penalty, respawn
  lockout, impact/edge values, checkpoint coefficients (next reset) and
  time bonus. Reset tuning restores a snapshot taken at module load.
  Reset high scores clears records with two-click confirm.
- Debug is desktop-only: CSS hides `#debugHud` on coarse pointers even if F
  toggles it. Telemetry/Tuning tabs, G/H/J pause-step and T camera follow
  are developer controls, not player options.
- Audio does not exist yet. Bill's later direction is an acid track plus
  808/909-hit SFX; options should reserve music/SFX volume and mute without
  pretending audio exists.

Implication: OPTIONS should not expose debug tuning. Start with genuinely
player-facing settings only (see §7), persisted separately, and keep debug
exactly as it is.

### Presentation and responsive layout

- Layout is split between `public/css/game.css` and rules injected at
  runtime by `public/js/cssSetup.js` (`addRule()` appends to the game.css
  stylesheet, so injected rules come later in cascade order). This already
  caused title-screen sizing surprises; front-end CSS should live in
  `game.css` with specific selectors, and `cssSetup.js` should not gain new
  front-end rules.
- `div.gameArea` is `min(1920px, 100vw)` × `min(1080px, 100vh)`, centred,
  `overflow: hidden`. The title screen escapes it with `position: fixed;
  inset: 0`.
- Existing breakpoints are essentially: default/desktop, `pointer: coarse`
  (phone/tablet touch layout: HUD strip, joystick, THRUST, debug hidden),
  and `pointer: coarse and orientation: landscape`. There is no distinct
  tablet layout, no width-based breakpoint except loading-screen
  `max-width: 600px`, and safe-area insets are used for touch controls/HUD.
- Touch targets: joystick ~104–144px, THRUST ~88–120px, completion buttons
  min-width 96px with 12px/20px padding. Menu items should be at least
  48px tall on touch, preferably 56px+.
- Build badge (`buildLabel()` in `public/js/buildInfo.js`, rendered in
  `htmlSetup.addHtml()`) must stay visible and clear of menu controls.

## 3. Proposed architecture (incremental, no rewrite)

### 3.1 Front-end state machine

Add explicit phases, keeping existing gameplay phases intact:

```text
title -> mainMenu -> levelSelect -> mainMenu
                  -> achievements -> mainMenu
                  -> options -> mainMenu
                  -> playing -> levelComplete -> mainMenu
                             -> gameOver -> mainMenu / retry
future: title/mainMenu -> attract -> title/mainMenu
```

Implementation shape:

- Declare in `gameState.js`: `phase`, `frontendScreen`
  (`title`/`mainMenu`/`levelSelect`/`achievements`/`options`/null),
  `selectedLevelId`, `menuFocusIndex` (keyboard/gamepad-style focus),
  `frontendIdleSeconds` (for future attract mode), and completion/game-over
  return target. Keep `preGame` temporarily as a derived/compatibility flag
  until all callers use `phase`, then remove it in a later tidy step.
- `code.js` remains the coordinator: it owns transitions that affect the
  game (`launchSelectedLevel()`, `returnToMainMenu()`, completion/game-over
  finalisation). `htmlSetup.js` renders screens from state; it should not
  decide progression or unlocks.
- Extend `updateMessageArea()` into `updateFrontend()` (name can stay
  `updateMessageArea` initially to minimise diff): choose screen from
  `phase`/`frontendScreen`, include selected level id, progression version,
  records version, achievements version and settings version in the cached
  display-state key so screens refresh when underlying data changes (the
  existing `recordsVersion` trick, generalised).
- Menu actions should be data-driven buttons with `data-action` /
  `data-level-id`, handled by one delegated click handler plus keyboard
  navigation in `eventHandlers.js`. Avoid inline `onclick` and avoid
  rebuilding the whole DOM every frame; render on state change only, as
  `writePlayerArea()` does now.
- Input guards: reuse the completion-screen lesson. After any screen
  transition, ignore activation input briefly (e.g. 250–350ms) so a tap or
  held THRUST/Enter cannot click through into the next screen or into
  gameplay. Title activation must not leak into menu PLAY; menu PLAY must
  not leak thrust/movement into the level.
- Keyboard (agreed 24 Dec): Up/Down (and W/S) move focus, Enter/Space
  activate in menus (Space is safe here because gameplay has not started,
  but the transition guard must swallow the same press), Escape/Backspace
  goes back. Mouse hover sets focus; touch tap activates directly. Focus
  must be visible. Gamepad support is a later possibility, not a first
  front-end requirement; keep menu actions abstract enough to add it.
- Attract-mode readiness: idle time is **30 seconds on the title screen
  only** for now (Bill, 24 Dec), not on the main menu. Centralise
  "deliberate input" detection and idle timing in the front-end state, keep
  gameplay input sources abstract enough that a demo driver can later feed the same movement/thrust
  directions, and ensure attract runs can be marked non-recording
  (no records, unlocks or achievements). No attract implementation now.

### 3.2 Level catalogue and metadata

Extend `public/js/levels.js`; do not create a parallel catalogue.

Each level definition gains front-end metadata alongside existing gameplay
fields:

```js
{
  id: 'E1',                    // stable front-end id, never reused
  number: 1,                   // legacy numeric id for existing records
  name: 'First Steps',
  category: 'easy',            // tutorial | easy | medium | hard
  difficulty: 'easy',          // separate from completion criteria
  version: 2,                  // existing record/version semantics
  description: '...',          // level-select text (via strings.js keys)
  objective: '...',
  intro: '...',                // handwritten intro text / strings key
  environment: 'arid',         // replaces numeric eMap lookup
  environmentFormat: 'png',
  timeLimitSeconds: 75,        // null where there is no timer
  completion: {
    requiresGoal: true,
    minimumScore: null,
    minimumCombo: null,        // exact meaning still to define, see §10
    requiredEvents: [],        // definable event / event sequence
  },
  fallPenaltyPercent: 10,
  spawn: {...},
  blocks: [...],
}
```

Notes:

- `category` drives grouping (Tutorials/Easy/Medium/Hard) and the id
  prefix (T/E/M/H + sequence). Difficulty/category stays separate from how
  a level is completed.
- **Completion is compositional, not a level-type enum** (Bill, 24 Dec).
  A level declares the conditions that apply, and **all criteria must be
  met for the next level to unlock or a high score to be registered**
  (Bill, 24 Dec):
  - tutorial: goal must be reached and a definable event or sequence of
    events must have occurred; no timer;
  - normal goal level: goal must be reached within the time limit, plus
    any per-level criteria defined for that level (combo count, score,
    event(s), etc.);
  - trick level: minimum score, no goal, within the time limit.
  In other words: if there is a goal, reach it; if there is a timer, beat
  it; if there are other criteria, meet them. A display label such as
  "goal", "trick" or "tutorial" may be derived from category/criteria for
  UI, records and achievements, but it is not the source of truth and a
  separate `type` field should not duplicate the criteria.
- Existing scoring still has a `mode` finalisation switch (`goal`/`trick`).
  Derive it in one place from the criteria during migration (goal required
  -> `goal`; no goal -> `trick`) and generalise finalisation when criteria
  are implemented, rather than storing a second, potentially contradictory
  mode/type. Validation must reject a level with no completion condition,
  undefined required events, or contradictory criteria; fail loudly in
  tests and fall back safely in production. Do not silently coerce unknown
  criteria to goal completion.
- Ordering/semantics still to settle before criteria are implemented
  (§10): what happens if the goal is reached before other criteria are met,
  whether a trick level completes as soon as its minimum score is reached
  or finalises at timer expiry (existing design says trick levels cannot
  be ended early), which score a minimum-score criterion compares against,
  what "combo count" means (multiplier, actions or banked points), and how
  required-event sequences behave after falls/respawns.
- Replace `levels.getLevel(number)` switch with a catalogue array plus
  `getLevelById(id)`, `getLevelByNumber(number)` (legacy/records),
  `listLevels()` and `levelsByCategory()`. Keep `getLevel` as a temporary
  compatibility wrapper during migration, then remove callers.
  Unknown ids must not silently return First Steps in the front end;
  locked/unknown selection should be impossible by construction and
  defended in `launchSelectedLevel()`.
- Environment/skybox lookup should take the level definition
  (`level.environment`) instead of numeric level. Update
  `environmentMap.js` cache key and `skybox.js` accordingly when level
  loading is made repeatable.
- Description/objective text goes in `strings.js` (e.g.
  `levels.E1.description`) or as keys on the definition, so localisation
  remains possible. Level names may stay in definitions initially.
- Initially selected level is First Steps, id **E1** (Bill, 24 Dec). It is
  not a tutorial, although its exact content may still change; material
  geometry/criteria changes should bump its level version for records.
  Until more levels exist, level select shows Tutorials/Easy/Medium/Hard
  groups with E1 available. Locked/future entries may be previewed (see
  §3.8), but do not invent playable levels in the front-end work; how many
  future placeholder slots to show is still open (§10).

### 3.3 Progression / unlocks

New small pure module, e.g. `public/js/progression.js`, with storage
injected like `createRecordStore(storage)` so it is unit-testable in Node:

- Storage key: `block.progression.v1`, value e.g.
  `{completedLevelIds: ['E1'], selectedLevelId: 'E1'}`.
- Pure functions: `isUnlocked(level, catalogue, progression)`,
  `completeLevel(levelId)`, `nextLevelId(...)`, `selectedLevel(...)`.
- Rules as specified:
  - tutorial levels always unlocked, any order, skippable;
  - main levels unlock sequentially within their difficulty progression;
  - completed levels remain replayable;
  - achievements never gate levels.
- Cross-difficulty rule (Bill, 24 Dec): **E1 is open; M1 unlocks after
  all Easy levels are complete; H1 unlocks after all Medium levels are
  complete.** Within Easy/Medium/Hard, levels otherwise unlock
  sequentially. Tutorials remain always available and do not gate E1.
- Completion is recorded only when all of the level's declared completion
  criteria (§3.2) are met in a counted run — all criteria gate both
  unlocking the next level and registering a high score (Bill, 24 Dec) —
  never from attract/demo runs,
  debug resets or game-over. The finalisation result needs to say which
  criteria were met/missed so completion, records, progression and
  achievements all use the same outcome.
- On completion, update progression and achievements at the same point
  records are updated in `finishLevel()`/`timeOut()`, before completion
  screens render, so unlocks/achievements can be shown there later if
  wanted. Keep the three completion screens unchanged initially.
- Migration: existing players with a counted `block.records.level1.v2`
  record have completed First Steps. On first progression load, seed
  completion from existing records (level number -> id mapping) so nobody
  loses unlocks. Never delete or rewrite old record keys in migration.

### 3.4 Records integration

- Level select detail reads `recordStore.loadAnyVersion(level.number,
  level.version)` for high score (`highestFinalScore`) and best time
  (`fastestGoalTimeSeconds`, levels with a goal/timer where applicable),
  plus progression for completion status. Show `(old)` marker semantics consistently if an
  older-version record is shown.
- If level ids later replace numeric identity entirely, keep `number` as
  the legacy record key or migrate keys explicitly with tests. Do not
  change `recordKey()` casually: it would orphan existing high scores.
- Future online leaderboards: keep a single result envelope at finalisation
  (level id, level version, completion criteria/outcome, total score,
  completion time, combo stats, timestamp, game build) produced in `code.js` and passed to
  records/progression/achievements. That is the seam a leaderboard client
  would later consume. No network code now.

### 3.5 Achievements

New pure module, e.g. `public/js/achievements.js`:

- Definitions as data: `{id, nameKey, descriptionKey, evaluate(context)}`
  or declarative criteria (`{kind: 'completeAllTutorials'}`) interpreted by
  one evaluator. Declarative criteria are easier to test and extend.
- Storage key: `block.achievements.v1`, value e.g.
  `{unlocked: {allTutorials: '2026-12-23T...'}, progress: {...}}`.
- First achievement: complete all tutorial levels. With zero tutorials in
  the catalogue it must not auto-unlock; require at least one tutorial and
  all of them complete.
- Evaluate after counted finalisation and after progression migration.
  Evaluation context: catalogue, progression, records summary, finalisation
  result. Achievements screen lists locked/unlocked with description and
  progress where meaningful (e.g. tutorials 2/3).
- Achievements never unlock levels and are not required for progression.
- Resetting achievements is separate from resetting records/progression;
  any reset UI needs explicit confirmation (see Options).

### 3.6 Options / settings

New pure module, e.g. `public/js/settings.js`, storage key
`block.settings.v1`, injected storage, defaults in one place.

Bill's direction (24 Dec) is that Options is **largely a placeholder for
now**. Build the screen/settings store so real settings can be added, but
do not over-invest in contents or expose debug tuning. Possible
player-facing entries, to confirm when the screen is built:

- Music volume + mute (placeholder/stored now, applied when audio lands).
- SFX volume + mute (same).
- Camera follow on/off (existing `gameState.objectFocus`, T key). Persist
  it and keep T working in game.
- Show build badge on/off? Optional; badge is useful for playtest reports,
  so default on and consider keeping it out of options until release
  polish. Not settled; placeholder screen does not need it.
- Controls summary (desktop/mobile text from `strings.js`), read-only.
- Danger zone, clearly separated: reset high scores, reset progression,
  reset achievements — each two-click confirm like debug reset, each
  scoped to its own keys. Whether these belong in player Options at all is
  not settled; debug reset high scores already exists, and a placeholder
  Options screen should not gain destructive resets by default.

Explicitly not in Options: thrust/scoring/awards/checkpoint tuning, pause
step, debug telemetry. Those stay in desktop debug (F).

Settings application points must be explicit: camera follow read at level
launch and on toggle; audio gains read by the future audio module; badge
visibility in `htmlSetup`/`updateFrontend`. Changing a setting must not
require reload unless stated.

### 3.7 Level loading / unloading — DONE 24 Dec 2026

Implemented and proved with E1 alone (see §8 Step 5). The design below is
retained as the record of what was built:

- `newGround.loadLevel(level, scene, physicsWorld)` /
  `newGround.unloadLevel(scene, physicsWorld)`:
  - remove level group from scene; dispose geometries, materials,
    edge geometries/materials, beacon materials, chequered canvas texture;
  - remove Ammo rigid bodies from physics world; destroy bodies, shapes,
    motion states, construction info and temporary transforms/vectors
    (audit existing leaks in `createLevelPhysics()` while there);
  - clear `levelBlocks`, checkpoint visuals and runtime lookups.
- Player: keep one player body/mesh across levels; `resetLevel()` already
  repositions it. Verify no per-level player state leaks (velocity, thrust,
  move directions, debug axes).
- Skybox/environment: rebuild or retexture per level environment, dispose
  old materials/textures, fix `skybox.setTexturesForLevel()` or replace it
  with `skybox.loadForLevel(level, scene)` / `unload(scene)`.
  `environmentMap.js` cache key becomes environment name; decide cache
  size/disposal so switching levels does not grow memory unboundedly.
- `code.js`: split `start()` into one-time engine setup (renderer, scene,
  lights, physics world, player) and per-level load. `resetLevel()` should
  assume the selected level is already loaded, or call load when
  `loadedLevelId !== selectedLevelId`. Keep `resetLevel(true)` semantics
  for launch/retry/restart.
- HUD: update level label to selected id/name on launch
  (`populatePlayerHud()` currently writes it once).
- Camera: `gameCamera.follow(..., snap)` already snaps on reset; verify
  framing for levels with different spawn/course direction. Camera
  currently assumes the existing course direction; new levels should keep
  that convention until camera work is commissioned.
- Memory-leak tie-in: repeated load/unload is exactly where leaks would
  compound. Add a repeat-load test (load E1 -> unload -> load E1 many
  times in headless Ammo/Three where feasible) and a manual long-run
  check. This step is the right place to investigate the known
  stutter/frame-dip issue, but do not silently expand scope into a full
  performance rewrite.

Until this step lands, the front end can still ship with the single
existing level selected; level select must not offer a PLAY-able level that
cannot actually load.

### 3.8 Screens and presentation

All screens are DOM in `#gameArea`, rendered by `htmlSetup.js` (or a new
`public/js/frontend.js` if `htmlSetup.js` growth becomes unwieldy — it is
already ~680 lines; a separate front-end renderer imported by `code.js` is
cleaner and keeps debug/HUD code untouched).

- **Title:** keep current black BLOCK splash. Text changes to
  "Press Enter" / "Tap" to continue to main menu (not directly into game).
  Keep controls line small or move it to main menu/options. Idle timer
  starts here for future attract mode.
- **Main menu:** BLOCK logo smaller at top, four large menu buttons:
  `PLAY E1`, `LEVEL SELECT`, `ACHIEVEMENTS`, `OPTIONS`. Selected level
  name shown under PLAY. Keyboard focus highlight, hover highlight, touch
  targets >=56px. Build badge clear of buttons.
- **Level select:** groups Tutorials / Easy / Medium / Hard. Each level
  entry shows id, name, completion tick and lock state. Focusing/tapping an
  entry previews it in a detail panel: name + id, description, objective,
  completion status/criteria, personal high score and best time where
  applicable. The detail panel has an explicit **SELECT** button (Bill,
  24 Dec): pressing SELECT chooses that level and drops back to the main
  menu, where PLAY names it. Locked levels are visible and can still be
  previewed, including any high-score information that exists, but their
  SELECT button is greyed out/disabled; show the unlock requirement.
  Future placeholder entries likewise preview as locked/unavailable rather
  than pretending to be playable. Back button + Escape returns without
  changing the selection. On desktop/tablet, list + detail side by side;
  on phone, detail below the list or as a compact header, with the list
  scrollable.
- **Achievements:** list with locked/unlocked state, name, description,
  progress. Back to main menu. Scrollable if it grows.
- **Options:** largely a placeholder screen for now (Bill, 24 Dec), with
  room for settings rows with large touch targets and values persisted
  immediately. Back to main menu. No debug tuning.
- **Completion/game over:** keep existing completion screens; End returns
  to main menu instead of title. Game over — "more of a go over" — offers
  **Retry** and **Main Menu** (Bill, 24 Dec), with keyboard equivalents
  and the usual click-through guards. A **Save replay** action may be added
  later when replays exist; do not build replay storage in the front-end
  pass. Optionally show "unlocked E2" / achievement toast later; not first
  pass.
- Strings: all new player-facing text in `strings.js` under `menu`,
  `levelSelect`, `achievements`, `options`, `levels.<id>` groups.
  Separate desktop/mobile instruction strings; never combine them.

### 3.9 Responsive / tablet layout

Define layout targets explicitly in `game.css`:

- **Phone portrait:** single column, logo top, menu buttons full-width,
  level select list scrolls, detail compact below/above.
- **Phone landscape:** two-column where height is scarce: logo/menu left,
  detail/options right; buttons still >=48px.
- **Tablet portrait/landscape (distinct target):** wider menu column,
  level select list + detail side by side, larger type, generous spacing;
  do not just scale phone layout. Use width + pointer media queries, e.g.
  `(pointer: coarse) and (min-width: 700px)` for tablet touch, while
  keeping desktop mouse layout for fine pointers at similar widths.
- **Desktop:** centred column, max-width, keyboard focus visible, hover
  states, no touch controls.
- Use `100dvh`, safe-area insets, `clamp()` type, and test orientations.
  Front-end screens are `position: fixed; inset: 0` like the title so they
  are not constrained by the 1920x1080-capped `gameArea`, but content max-widths
  keep them arcade-like rather than stretched website pages.
- Accessibility basics: real `<button>` elements, visible focus, aria
  labels where icon/lock only, sufficient contrast, reduced-motion respect
  for any menu animation.

## 4. What can be reused

- Loading splash and startup gating (`index.html`, `loadingScreen.js`).
- Title screen DOM/CSS and Enter/tap-only activation.
- `startRequested` launch flag and `resetLevel(true)` launch/retry path.
- Completion screens, Back/Next/End buttons and input guards.
- Scoring (`scoring.js`), checkpoints (`checkpoints.js`), awards,
  rotations, notifications — untouched by front-end work.
- Records store (`records.js`) for high score/best time, including
  old-version handling and scoped `clearAll()`.
- `strings.js` for all front-end text.
- Build badge (`buildInfo.js`).
- Touch controls, HUD and debug, hidden appropriately per screen.
- Existing tests as regression protection (37 tests at time of writing),
  especially scoring finalisation, records, checkpoints and title input.

## 5. What needs changing

1. `gameState.js`: declare front-end phase/screen/selection/focus/idle
   fields; stop adding undeclared fields.
2. `code.js`: front-end transitions, launch selected level, return to menu,
   completion/game-over integration with progression/achievements,
   generalised display-state caching, split one-time engine setup from
   per-level load.
3. `htmlSetup.js` (or new `frontend.js`): render title/main menu/level
   select/achievements/options; update HUD level label per launch.
4. `eventHandlers.js`: menu keyboard navigation, delegated menu clicks,
   transition input guards, Escape/back handling; keep gameplay input
   unchanged while playing.
5. `keyPresses.js`: do not let F/G/H/J/T act inappropriately behind menus.
6. `levels.js`: catalogue with ids/categories/difficulty/completion
   criteria/metadata;
   lookup by id; environment per level; no silent fallback in front end.
7. `records.js`: `validateLevel()` extended or moved; result envelope;
   keep record keys stable.
8. `newGround.js`, `skybox.js`, `environmentMap.js`: repeatable level
   load/unload with disposal.
9. `game.css`: front-end screens, menu buttons, level select grid/detail,
   achievements/options lists, phone/tablet/desktop breakpoints.
10. `strings.js`: menu/level/achievement/options text.
11. New pure modules: `progression.js`, `achievements.js`, `settings.js`
    (storage-injected, unit-tested).
12. `tests/game.test.mjs`: catalogue validation, progression unlock rules,
    achievement evaluation, settings defaults/persistence, records
    migration seeding, front-end input rules, level load/unload repeat test
    where feasible.

## 6. Architectural issues and dependencies

- **One-shot level construction** is the blocker for multi-level play
  (§3.7). Front-end screens can precede it, but level select must not
  promise levels that cannot load.
- **Mutable singleton state** (`gameState`, `newGround`, `skybox`,
  module-level scoring/checkpoints in `code.js`) makes transitions easy to
  get subtly wrong. Mitigate with explicit phase transitions in `code.js`
  only, render-on-change, and transition tests.
- **Two keyboard listeners** (`eventHandlers.js`, `keyPresses.js`) plus
  button clicks: define who owns keys per phase. Gameplay keys only while
  playing; menu keys only in front end; debug keys desktop-only and never
  behind a menu action.
- **CSS split** between `game.css` and runtime-injected `cssSetup.js`
  rules: front-end CSS in `game.css` only, specific selectors, verify
  coverage/focus at phone/tablet/desktop sizes in the preview.
- **Storage versioning:** progression/achievements/settings each get
  versioned keys and tolerant parsing (corrupt/missing data falls back to
  defaults, never blocks startup). Records keys unchanged.
- **Completion-criteria semantics** (§3.2/§10) must be pinned down before
  unlocks mean anything for levels with score/combo/event criteria.
- **Attract mode** needs idle detection, a demo input source and
  non-recording runs. Keep those seams; do not implement demo play now.
- **Online leaderboards** need identity/anti-cheat/backend decisions later.
  Only preserve the result envelope seam now.
- **Memory leak known issue:** level load/unload and long menu/game loops
  must not add per-frame DOM rebuilds or undisposed Three/Ammo objects.
  Front-end rendering is on state change only.

## 7. Options screen — proposed contents

Bill's direction (24 Dec): **largely a placeholder for now.**

Possible contents when it stops being a placeholder:

- Music volume / mute (persisted; audible once audio lands).
- SFX volume / mute (persisted; audible once audio lands).
- Camera follow: On/Off (existing T toggle, persisted).
- Controls summary (read-only, platform-appropriate).
- Back.

Not settled and not needed for a placeholder: build-badge toggle, reset
records/progression/achievements in player options vs debug-only,
fullscreen button, quality/performance toggle. Keep the first options
screen minimal and honest; add resets only with strong confirmation, or
leave resets in debug for now.

## 8. Implementation sequence (small steps)

Each step: work on `development`, tests pass, preview verified with new
badge loading/starting, report commit. Do not proceed to the next step
unasked.

1. **Catalogue/metadata (no UI change) — DONE 24 Dec 2026.**
   `levels.js` is now a catalogue: First Steps is E1 (legacy number 1 kept
   for existing records), category/difficulty, description/objective/intro
   string keys, environment, and compositional completion criteria with
   the legacy scoring mode derived from them. Catalogue lookups
   (`listLevels`, `getLevelById`, `getLevelByNumber`, `levelsByCategory`),
   definition/catalogue validation and tests added; unknown levels return
   null instead of silently substituting First Steps. Game still boots to
   title and plays exactly as before. Pure progression/achievements/
   settings stores were split out of this step (see revised recommendation
   below) and follow with the front-end state machine.
2. **Front-end state machine + main menu — DONE 24 Dec 2026.**
   Title (Enter/tap only) -> main menu with PLAY E1 launching the level;
   LEVEL SELECT / ACHIEVEMENTS / OPTIONS screens present but minimal
   (level select shows T/E/M/H groups with E1, completion/record and
   SELECT; achievements lists Tutorial Graduate and Combo x5 with
   progress; options largely placeholder with persisted camera-follow
   toggle and controls summary). Back buttons + Escape, keyboard menu
   navigation (arrows/W/S, Enter/Space), input guards so gameplay/debug
   keys do not act behind menus. Completion End returns to main menu;
   game over offers Retry/Main Menu buttons. Pure progression,
   achievements and settings stores landed with it: unlock rules
   (E1 open, sequential, M1 after all Easy, H1 after all Medium),
   records-seeded completion, selection persistence, achievement
   evaluation on counted completion, settings defaults/clamping — all
   unit-tested. Gamepad later.
3. **Level select detail + selection persistence — mostly DONE.**
   Groups drawn only from catalogue levels that exist (no placeholder
   slots — settled 24 Dec 2026), locked preview with SELECT greyed out,
   completion/record status and description shown, SELECT returning to
   main menu, selection persisted and reflected in PLAY label. Remaining
   polish: a fuller detail panel (criteria/objective/best time).
4. **Achievements + options completion — partly DONE.**
   Achievements evaluate on counted completion with progress display;
   live in-gameplay unlocking (e.g. Combo x5 toast) still to do. Options
   has persisted camera-follow toggle plus Testing Unlock all / Reset
   progress (27 Dec 2026, touch-accessible for mobile playtesting);
   audio settings arrive with the audio.
5. **Repeatable level load/unload — DONE 24 Dec 2026.**
   `newGround.loadLevel/unloadLevel`, `skybox.loadForLevel/unload` and the
   single-entry `environmentMap` cache dispose geometries, materials,
   chequered/skybox/environment textures and Ammo bodies/shapes/motion
   states/construction info/temporaries. `code.js` `loadSelectedLevel()`
   is the one load path (startup and reset; no-op if already loaded), the
   player body/mesh persists with its environment map repointed per level,
   and the HUD shows the selected level id (E1). A desktop-debug Tuning
   button ("Unload and reload level") forces a full cycle for manual
   proof. Tests cycle E1 load -> unload 25 times with injected fake
   THREE/Ammo/document and assert every created resource is disposed
   exactly once and scene/physics return to empty. A second real level
   definition had not been loaded yet at that point; E2 (below) is the
   first real switch.
5b. **Second level E2 — DONE 24 Dec 2026.**
   E2 "Sideways" added to the catalogue (wood skybox/environment, 90s,
   two checkpoints, lateral route), drawn automatically by level select,
   locked until E1 is completed, with its own records. Level switching
   on PLAY is covered by a loading screen reusing the boot loading
   styles without the logo (spinner + LOADING, 400ms minimum, no
   four-second boot minimum), shown only when the selected level is not
   already loaded and held until skybox/environment textures are ready.
   Selection in level select no longer rebuilds the scene; loading is
   deferred to PLAY. A level intro screen can replace/augment this
   cover later.

6. **Progression in anger — DONE for E1 -> E2 (24-27 Dec 2026).**
   Unlock flow proven end-to-end with two real Easy levels, in the
   browser via Testing Unlock all and on Bill's phone by completing E1.
   Still open: compositional criteria beyond goal-only (semantics in
   GAMEPLAY_OUTSTANDING_QUESTIONS.md) and unlock messaging on the
   completion screen if wanted.
7. **Responsive polish pass.**
   Phone portrait/landscape, tablet portrait/landscape, desktop;
   touch-target and focus audit; screenshot checks.
8. **Later, separately commissioned:** attract mode, audio (acid track +
   808/909 SFX), online leaderboards, advert on title screen.

Steps 1–4 are front-end only and protect gameplay by construction.
Step 5 was the risky engine step and was not bundled with UI work.

**Revised recommendation (23 Dec 2026, evening):** do the catalogue/
metadata part of Step 1, then Step 5 (repeatable level load/unload)
**before** building menu screens. Loading another level is the
architectural foundation PLAY, level select, intro screens, skyboxes,
attract mode and replays all depend on; building UI around the current
one-shot level construction risks rework and false promises in level
select. Level load/unload can be proved with the existing level alone
(load -> unload -> load repeatedly, no visible change) before any menu
exists. Pure progression/achievements/settings stores can follow with
the front-end state machine.

## 9. Protecting existing gameplay and records

- No changes to scoring, checkpoints, awards, rotations, physics values or
  level geometry in front-end steps.
- Existing record keys (`block.records.level1.v2` etc.) are read, never
  rewritten or deleted by migration; progression seeding is additive.
- Completion still updates records immediately at finalisation, before
  completion screens, exactly as now.
- Title still waits for Enter/tap only; Space/joystick/THRUST still cannot
  start gameplay; transition guards prevent click-through.
- Debug (F, Telemetry/Tuning, resets, G/H/J) remains desktop-only and
  functional; tuning values are not moved into Options.
- Every step keeps the full test suite green and adds tests for new pure
  logic; preview verification confirms badge, title waiting, menu
  navigation, launch, timer/HUD running and no errors.
- `master` untouched until Bill asks for promotion by pull request;
  Cloudflare Pages config unchanged; no new dependencies.

## 10. Decisions recorded 24 December 2026

Bill answered the original decision list as follows. These are directions
for implementation when commissioned; nothing here has been implemented yet.

1. **Existing level id:** First Steps is **E1**. It is not a tutorial,
   although it may not stay exactly as it is.
2. **Cross-difficulty unlocks:** E1 open; M1 after all Easy levels are
   complete; H1 after all Medium levels are complete.
3. **Future/locked slots in level select:** entries can be previewed,
   including level and high-score information where it exists, but the
   **SELECT** button is greyed out for a locked level (Bill confirmed
   24 Dec that "unlocked" in his original message was a typo for locked).
   Still open: exactly
   how many future placeholder slots to show per group.
4. **Level-select flow:** preview a level in level select, then press
   **SELECT** to choose it and drop back to the main menu. Back leaves the
   selection unchanged.
5. **Completion:** compositional criteria rather than a level type (§3.2):
   tutorial = goal + definable event/sequence, no timer; normal goal =
   goal within time plus any per-level criteria (combo count, score,
   event(s)); trick = minimum score, no goal, within time. A type label
   may be derived from the structure, but no separate type is needed as
   the source of truth. All criteria must be met for the next level to
   unlock or a high score to be registered (Bill, 24 Dec). Still open:
   goal-before-criteria run ordering/termination, trick
   completion at minimum score vs timer expiry, which score is compared,
   the exact meaning of combo count, and required-event sequence behaviour
   after falls/respawns.
6. **Game over:** Retry and Main Menu actions; possibly Save Replay later.
7. **Options:** largely a placeholder for now.
8. **Menu input:** keyboard navigation as proposed sounds good; gamepad
   possibly later.
9. **Attract mode:** 30 seconds idle on the title screen only for now.
10. **Advert:** still a future possibility on the title screen; no advert
    implementation or layout reservation in the front-end work.

## 11. Out of scope for this plan's implementation

- Attract mode implementation.
- Music/SFX implementation (settings storage only).
- Online leaderboards, accounts, backend.
- Level editor, new playable levels, new block types.
- Advert integration.
- Rewriting rendering/physics or replacing Three.js/Ammo.js.


## 12. Further thoughts recorded 23 Dec 2026 (evening)

These are Bill's directions for the plan, not new implementation.

### Level intro screens

- Every level gets an intro screen before play: definitely tutorials
  (describe the tutorial objective), and levels proper too, handwritten
  per level.
- Flow becomes Main menu -> PLAY -> level intro -> Game. Intro shows
  level id/name, objective/description, controls reminder where relevant,
  high score/best time, and a clear start action plus Back to main menu.
- Intro text is per-level metadata (`intro` text/strings key on the level
  definition, §3.2), not generated from block data. Tutorial intros may
  need staged instructions later; keep the first version one screen.
- Implemented 29 Dec 2026 (Bill): intro screens like the post-level
  screens — Back/Next input to clear, potentially several screens,
  game frozen until all are cleared — replacing the timed intro
  banner. T1 is staged Controls → Thrust (tap versus hold) →
  Thrust meter → Objective with device-specific wording; every other level shows its
  existing intro text as one screen pending Bill's content review.
  Back on the first screen returns to the main menu; R quick-restart
  skips the screens. Intro body text renders one sentence per line
  (Bill, 29 Dec 2026).
- The intro is also the natural place to finish loading the selected
  level (geometry/physics/skybox) before the timer starts, and to show a
  brief loading state if a level/skybox is not ready. Timer and physics
  must not run behind the intro.

### Achievements during active gameplay

- At least some achievements unlock during play, not only at finalisation
  (e.g. land/bank a x5 combo). The achievement evaluator therefore needs
  a live event feed, not just the finalisation context in §3.5.
- Existing seams: `gameplayEvents.js` contact/landing/impact events,
  scoring outcomes in `code.js` (`processScoringOutcomes()`), combo
  banked/lost display, checkpoint/face/edge/rotation awards. Achievements
  should subscribe to a small normalised event stream
  (`comboBanked {multiplier, points}`, `checkpoint`, `edgeLanding`,
  `levelCompleted`, ...) emitted from `code.js`, rather than reaching
  into scoring internals.
- Unlock presentation during play must not obscure the block: small toast
  away from combo/rotation displays, queued, respecting the existing
  notification spacing rules; full detail on the achievements screen and
  optionally the completion screens.
- Tutorial completion detection is the same mechanism: a tutorial's
  completion criteria are goal reached plus its definable required
  event/sequence, with no timer (§3.2),
  progression records it, and achievements such as "complete all
  tutorials" evaluate from progression. Live achievements and tutorial
  objectives should share the event stream, not duplicate detection.
- Attract/demo/replay playback must not unlock achievements (§3.1
  non-recording runs).

### Skyboxes per difficulty, then per level

- Bill will build further skyboxes: initially probably one per category
  (T/E/M/H), ultimately one per level.
- Level metadata therefore carries `environment` explicitly (§3.2), with
  category defaults as fallback: level environment -> category
  environment -> arid. `environmentMap.js` cache and `skybox.js` must key
  by environment name and dispose/replace cleanly on level load/unload
  (§3.7). Environment mapping on blocks and skybox must change together.
- Asset naming/loading: keep the existing six-face texture convention
  (`<name>_ft/_bk/_up/_dn/_rt/_lf`) until there is a reason to change;
  preload the selected level's skybox during the intro screen so gameplay
  does not hitch.

### Back buttons everywhere

- Every front-end screen has an explicit Back button (bottom-left,
  matching completion screens) plus Escape/Backspace on desktop:
  level select -> main menu without changing selection, achievements ->
  main menu, options -> main menu, level intro -> main menu.
- Options changes: recommendation remains apply immediately and persist
  once real settings exist, Back
  simply leaves; no hidden unsaved state. Level select Back must not
  change the selected level; only an explicit selection does.
- Back/Next/End buttons must follow the existing completion-button rules:
  never linger into gameplay, never click through, input guard after
  transitions.

### Attract mode: live demo, and replays

- Bill had imagined attract mode as video; live-generated demo play via
  recorded/scripted input is more exciting and avoids large video assets.
  Both remain possible; the architecture should not foreclose either.
- Live demo requirements: deterministic-enough simulation, a demo input
  source feeding the same movement/thrust directions as keyboard/joystick,
  non-recording run flag (no records/unlocks/achievements), any deliberate
  input exits to title/menu, and level load/unload so demo levels can
  rotate.
- Replays follow naturally: record per-run input (timestamped direction/
  thrust changes, or fixed-timestep input samples), level id + version,
  game build, RNG seed if randomness is ever added, and final result.
  Playback feeds inputs through the same path as attract mode.
- Architectural implications to preserve now:
  - gameplay input enters through one abstraction (`eventHandlers.js`
    directions today; formalise before attract/replays);
  - fixed-timestep physics option for replay fidelity (current loop uses
    clamped variable delta; pause-step already uses fixed 1/60 steps);
  - level definitions versioned (already) so a replay knows what it was
    recorded on; old-version replays may not reproduce exactly;
  - result envelope (§3.4) can carry a replay reference alongside high
    scores/leaderboards later;
  - storage size: input-event replays are small; localStorage may suffice
    for a best-run replay per level, backend only for sharing.
- No attract or replay implementation in the front-end work; keep the
  seams above.

### Tuning notes from play (23 Dec 2026)

- Only tuning verdict so far: the game is fun. A combo can be kept going
  for the whole of First Steps, which feels good, especially landing an
  edge landing at the end of a big combo.
- Concern: the player can thrust through the whole level, which seems
  possibly wrong even after thrust is exhausted. Do not retune thrust in
  isolation; more level variation is needed to tune properly. Tutorial
  levels breaking down individual features (and a final combined
  tutorial) will help tuning as well as teaching.
- Recorded for Step 11 (tune and expand) and level design; no values
  changed by the front-end plan.
