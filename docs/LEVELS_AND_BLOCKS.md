# Adding levels and block types

Authoring guide for the level catalogue and block vocabulary, current as
of 30 Dec 2026 (post-v0.4 development). Design decisions live in `GAMEPLAY_DESIGN.md`;
this document is the practical checklist.

## Adding a level

Levels are plain data in the catalogue in `public/js/levels.js`. Level
select, progression, records and loading all draw from the catalogue, so
a new definition appears everywhere automatically — no menu code changes.

Each level needs:

- `id` — `T`/`E`/`M`/`H` plus sequence number (e.g. `E3`). The prefix
  must match `category` (`tutorial`/`easy`/`medium`/`hard`).
- `number` — unique positive integer. This is the records identity
  (`block.records.level<number>.v<version>` in localStorage); never reuse
  another level's number or existing records will be orphaned/mixed.
- `name`, `difficulty`, `version` (bump when the layout changes enough
  that old records should be marked old-version).
- `descriptionKey`, `objectiveKey`, `introKey` — keys into
  `public/js/strings.js` under `levels.<id>`. Player-facing text lives
  there, never hard-coded in the definition.
- `introScreens` (optional) — staged intro screens shown before the
  level starts, game frozen (physics, timer, spawn drop) until every
  screen is cleared with Back/Next, like the post-level screens. Each
  screen is `{headingKey, bodyKey}` or `{headingKey, mobileBodyKey,
  desktopBodyKey}` when wording is device-specific (no string mixes
  desktop and mobile references). Without it, the level gets one
  screen: its `introKey` text plus the device controls line. T1 is
  the staged example (Controls → Thrust → Thrust meter → Objective); other levels'
  single-screen content is awaiting Bill's review. Back on the first
  screen returns to the main menu; R quick-restart skips the screens.
- `spawnDrop` (optional) — the deliberate spawn drop whose landing
  Impact starts a combo. Default on, using
  `gameConfig.player.spawn` height/velocity. `false` plus a spawn
  at resting height for no drop at all (T1/T2 spawn y 0.5 on the
  start block, including fall respawns: confusing before combos
  are taught, Bill 29 Dec 2026); `{heightOffset, downwardVelocity}` overrides either value
  (e.g. a future combo tutorial).
- `environment` / `environmentFormat` — skybox and environment-map name
  and file extension. Assets are the six faces
  `public/images/environment_map/<name>_<ft|bk|up|dn|rt|lf>.<format>`.
  Existing sets: `space` (png, T2/E1), `arid` (png, T1/E2), `wood`
  (jpg, E3), `acid` (base64 jpg, E4).
- `timeLimitSeconds` — or `null` for no timer (tutorials).
- `hudElements` (optional) — which player-centred HUD elements the level
  shows: `{thrust, combo, rotations, notifications, time, score}` booleans,
  defaulting to all on. Tutorials switch elements on gradually as they are
  taught (Bill, 2 Jan 2027: T1 movement/placement only, no thrust UI, score
  or notifications; T2/T3 thrust only; T4/T5 thrust plus their one skill's
  notifications, still no score/combo/rotations);
  the resolved set lives in `gameState.hudElements` during play. Session score sits
  under the left end of the thrust bar, time under the right end
  (white scaling to red over `gameConfig.hud.timeWarningSeconds`).
- `visibleNotifications` (optional) — which trick-notification categories
  the level shows (`faceTouch`, `allSixFaces`, `impact`, `rotations`,
  `fallPenalty`, `checkpoint`, `checkpointsMissing`, `edgeLanding`).
  Undeclared means all of them. A tutorial declares only the skill it
  teaches (T4: `checkpoint` + `checkpointsMissing`; T5: `impact`), so
  other skills the physics awards stay invisible until their lesson.
  Resolved into `gameState.visibleNotifications` on reset; high-score
  challenge mode clears it (full UI).
- `completion` — compositional criteria, no level-type field:
  `{requiresGoal, minimumScore, minimumCombo, requiredEvents}`. Every
  declared criterion must be met for the run to count (unlock next level
  and register a high score). Semantics for minimum score/combo and
  required-event sequences are still open — see
  `GAMEPLAY_OUTSTANDING_QUESTIONS.md` — so until they are settled, new
  levels should use goal-only criteria like E1-E3.
- `fallPenaltyPercent`, `spawn` (`{x, y, z}` above the start block).
- `blocks` — see below. Exactly one `start` and, for goal levels, one
  `finish`; checkpoints optional and any-order.

Unlock rules (in `public/js/progression.js`, not per-level data):
tutorials always available; E1 open; within a difficulty levels unlock
sequentially; M1 after all Easy complete; H1 after all Medium complete.
Completed levels stay replayable. Options > Testing offers Unlock all
(an override flag, not fake completions) and Reset progress for
playtesting on any device.

### Blocks in a level definition

```js
{id: 'step-1', x: 5, z: -20, width: 6, depth: 6, top: 1,
 type: 'step', rotationX: -5}
```

- `id` unique within the level; stable, because gameplay events and
  face-scoring key off it.
- `top` is the height of the upper surface at the block's centre, which
  makes designing steps easier than working with box centres.
- `rotationX`/`rotationZ` in degrees; start, checkpoint and finish stay
  flat.
- Courses currently run towards negative z; the follow camera assumes
  that direction.
- The thrust test checks every consecutive gap/height gain in every
  catalogue level is crossable — a level that fails it is a design bug,
  not a test bug.

Loading: selecting a level only records the selection; the level loads
on PLAY behind the boot-style loading cover (no logo), which waits for
skybox/environment textures. `newGround.loadLevel/unloadLevel` and
`skybox.loadForLevel/unload` dispose all geometries, materials, textures
and Ammo bodies/shapes; anything a new block type creates must be
disposed there too (the 25-cycle disposal test asserts exactly-once
disposal).

## Adding a block type

Current types (`public/js/newGround.js` styles): `start`, `normal`,
`step`, `narrow`, `checkpoint`, `slippery` (friction 0.05), `bouncy`
(restitution 0.8), `moving` (orange; per-block `motion` in the level
definition — lateral `{axis, amplitude, periodSeconds, phase}` or spin
`{spin: 'x'|'y'|'z', periodSeconds, phase}`, motion a pure function of
the level clock, kinematic body with velocity set for friction
carrying; E4's spinner uses `spin: 'x'`, a horizontal axis across the
level with the top moving towards the finish), `finish`. A new type needs:

1. A style entry: colour (reflective environment mapping is part of the
   game's character — keep it), friction, restitution.
2. Physics behaviour: static body by default. Moving/crumbling types
   need their per-frame update hooked into the level runtime and their
   state reset on level load/respawn; kinematic bodies must carry the
   player plausibly (friction) rather than sliding out from under them.
3. Gameplay interaction: does contact score (face awards are currently
   per-level `faceTouches` eligibility — E2/E4 are 'all' except
   start/checkpoint/finish, default 'normal' — decide per type/level),
   does it emit events for
   achievements/tutorials, how does it interact with combos, checkpoints
   and respawn?
4. Disposal: every geometry/material/texture/Ammo object created must be
   released in `unloadLevel`, covered by the disposal test.
5. A level that teaches/uses it, plus strings for its description.
   Tutorials are added per mechanic as it lands.
6. Validation: extend `validateLevelDefinition` if the type has
   structural rules (like start/finish uniqueness), and add tests for
   the mechanic itself, not just its presence.

Planned order: moving blocks landed as E4 (28 Dec 2026); next
crumbling/falling, then sticky, plus shape variety (ramps, beams,
walls, ceilings/gates to constrain thrust routes rather than nerfing
thrust). Level editor deferred until the block vocabulary stabilises.
