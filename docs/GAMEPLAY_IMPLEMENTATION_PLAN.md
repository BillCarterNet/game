# Block Gameplay Implementation Plan

**Status:** Living implementation plan and tracker
**Last updated:** 23 December 2026
**Design:** [GAMEPLAY_DESIGN.md](GAMEPLAY_DESIGN.md)
**Open decisions:** [GAMEPLAY_OUTSTANDING_QUESTIONS.md](GAMEPLAY_OUTSTANDING_QUESTIONS.md)

Work directly on `development`; never push directly to protected `master`.
Do not proceed to the next step unasked. Each step should be commissioned,
implemented, tested and reported separately.

Build identification: the on-screen badge/debug header shows environment,
date, time (Europe/London) and step, e.g. `DEV · 23 Dec 19:29 · v0.2` /
`0.2.0+dev.20261223.1929.v02`. This is not a release version. Base release is `v0.2` from 21 Dec 2026. Update `gameConfig.build` date/time/step for each
meaningful push so what is on screen can be tracked against GitHub.

## Tracker

| Step | Work | Status | Evidence / notes |
| --- | --- | --- | --- |
| 1 | Settle prototype rules and playtest defaults | Done | Design defaults settled 16 Dec 2026; commit `37c4802` |
| 2 | Contact identity, gameplay events and telemetry | Done | Commit `ab38d8e`; tests 10/10; development preview verified. No scoring or behaviour change |
| 2a | Debug-panel tidy after Step 2 | Done | Removed PLAYER / PLAYER MOVEMENT / CAMERA (`9bfc862`), viewport-scrollable panel (`09b52e9`), fixed-height gameplay-events box (`afe2fd7`), Historic FPS graph hidden not deleted (`f4ac3cd`) |
| 3 | Banked/unbanked score and combo state as testable logic | Done | `public/js/scoring.js`; tests 16/16. Debug SCORING telemetry added; no gameplay event awards points yet |
| 4 | Indestructible player and new falling/respawn rules | Done | Health/falls removed; fall penalty and 0.8s Respawn lockout implemented; tests 17/17 |
| 5 | Notifications and combo HUD | Done | Implemented after Step 6 at Bill’s request; pooled floating notifications and persistent combo HUD; tests 20/20 |
| 6 | Rotation and airborne tricks | Done | Delta-quaternion pending rotations, reversal handling, top/checkpoint/finish conversion; tests 19/19 |
| 7 | Face, impact and stable-landing awards | Done | Normal-block face masks, uncapped impact formula, stable-landing banking; tests 22/22 |
| 8 | Generalise checkpoints | Done | Trigger volumes, any-order all-required, once-only checkpoint scoring/bonuses, visited visuals, chequered final, early-final termination; tests 27/27 |
| 9 | Level modes, finalisation and records | Done | Goal/trick finalisation, breakdown, per-level/version local records, explicit phase; tests 29/29. Repeatable load/unload remains future engine work |
| 10 | Debug workflow improvements | Done | Telemetry/Tuning tabs, tuning sliders, min FPS removed, G/H/J pause-step; tests 30/30 |
| 10a | v0.2 cleanup | Done | Session/total terminology, beside-player displays, half-rotations, chequered finish faces, player-facing strings, docs refresh; tests 36/36 |
| 11 | Tune and expand | Not started | Playtesting after scoring exists; next only when commissioned |

## Current state

- Step 2 event foundation exists: stable block IDs, Ammo body user indexes,
  contact aggregation by block, block-local face classification with
  confidence, pre-step velocities/closing speed, and events for face/top
  contact, landing, impact, separation, checkpoint crossing, falling out of
  the world and resets.
- Desktop debug shows THRUST, COLLISION, GAMEPLAY EVENTS, SCORING, GAME
  STATE and PERFORMANCE. The gameplay-events box is fixed-height with
  internal scrolling. The Historic FPS graph is hidden, with code/history
  retained.
- Step 3 scoring/combo state exists in `public/js/scoring.js`, separate from
  rendering and Ammo.js. It accepts scoring events, tracks banked score,
  unbanked base points, multiplier, combo expiry, stable-landing banking,
  falling break/penalty, trick-expiry loss, goal-completion banking and
  finalisation. Variety/repeat hooks are present but neutral by default
  (`varietyBonusPerDistinctType: 0`, `repeatEventFactor: 1`) until
  playtesting chooses values.
- Step 4 is implemented: health and falls statistic removed, impacts do not
  damage the player, falling breaks the combo and deducts
  `max(1000, 10% of banked score)`, respawn is at start/most recent
  checkpoint with thrust restored, timer keeps running, and central
  `Respawn` text shows during a 0.8-second control lockout
  (`gameConfig.respawn.lockoutSeconds`, playtest default).
- Step 5 is implemented after Step 6: world-to-screen floating notifications
  with visible cap/merging, floating notifications; combo/rotations displays now sit beside the player.
- Step 6 is implemented: airborne delta-quaternion
  rotation tracking regardless of axis, reversal subtracts accumulated
  rotation, rotations count in halves beside the player and reset the combo timer, and a sequence
  converts to one combo action on top-surface contact, ordinary checkpoint
  or successful finish. Playtest values: 100 points first rotation, +50
  increasing increment per extra spin (`gameConfig.rotation`). Falling
  discards pending rotations.
- Step 7 is implemented: normal-block six-face masks (top 100, side 250,
  bottom 1000 live combo points, once per face per level), all-six bonus
  1000 recorded for final breakdown only, uncapped impact awards above
  impulse 750 at 0.5 points/impulse, and stable-landing detection
  (0.3s, linear/angular speed <= 0.5) banking the combo, plus edge
  landings (balanced on an edge, 2500 points, Bill 19 Dec 2026).
- Step 8 is implemented: checkpoints have explicit trigger volumes and
  segment-crossing detection, all ordinary checkpoints are required in any
  order, scoring is once-only into the combo (100/unit height above
  the checkpoint + 50/unit overall speed + 150 per rad/s spin, no base
  value since 2 Jan 2027, uncapped), respawn
  follows the most recently passed checkpoint, visited checkpoints turn
  green, the finish block has chequered front/side faces, goal bonuses are post-level, and reaching the final early terminates
  the run with score not counted.
- Step 9 is implemented: validated level mode/version/time limit/fall
  penalty, goal finalisation on completion, trick finalisation on timer
  expiry losing active combo, three completion screens (session breakdown, bonus, total score + records table),
  per-level/per-version local-storage records with `(new)`/`(old)` marking,
  and explicit game phase. Repeatable level load/unload with disposal
  remains future engine work.
- Step 10 is implemented: debug Telemetry/Tuning tabs in same panel, tuning sliders, min FPS removed, G pause with H/J frame stepping.
- v0.2 was merged to `master` on 21 Dec 2026 (PR #10, merge `837710b`);
  Bill said he would make the GitHub release/tag himself.

## Known issues

- Possible memory leak / performance degradation over time (Bill, 23 Dec
  2026): leaving the game running for a while produces stutters and frame
  rate dips. Not investigated yet; jot down only for now. Likely areas to
  check when commissioned: Ammo temporary objects not destroyed, per-frame
  allocations/DOM writes, notification/debug history growth, and level
  load/unload disposal.

## Later: music and SFX

- Bill's loose plan (23 Dec 2026): use one of his acid tracks as music.
  SFX should be 808/909 drum-machine hits so they blend with the music but
  remain noticeable; e.g. 909 snare and rimshot triggered from game events
  such as combo banked/lost. Music and SFX are later in development, after
  title screen / core flow. The 22 Dec combo-SFX audition reel (coin
  arpeggio / wooden knocks / synth zap) is superseded by this direction.

## Title screen

- Implemented 23 Dec 2026: minimal black title screen with white BLOCK logo
  contrasting the white Carter Computing Company loading screen. It waits
  for Enter (desktop) or tap (mobile) only; Space, joystick and THRUST do
  not start the game. End/game-over return to title/pre-game state.
- An advert could eventually go on the title screen; no advert, layout
  reservation or monetisation decision yet (still a future possibility,
  confirmed 24 Dec 2026).
- Proper front end is planned in docs/FRONTEND_IMPLEMENTATION_PLAN.md:
  Title -> Main Menu (PLAY E1 / LEVEL SELECT / ACHIEVEMENTS / OPTIONS) ->
  level intro -> game, with decisions recorded 24 Dec 2026 (§10 there).
  Catalogue/metadata and repeatable level load/unload were implemented
  24 Dec 2026; menu screens are next.

---

## Implementation steps

### Step 1: Prototype rules settled for implementation

Step 1 is settled enough to start implementing:

- Fall penalty defaults to `max(1000, 10% of current score)`.
- Anything performed in active gameplay counts for multiplier growth.
- Combo window defaults to 0.6 seconds; stillness/stable-landing duration
  defaults to 0.3 seconds.
- Checkpoint height is magnitude of centre-separation vector; overall speed
  is magnitude of velocity vector. Point coefficients remain debug tuning
  values.
- Final-breakdown face defaults are top 100, side 250, underneath/bottom
  1000. All-six-faces value remains to be chosen.
- Top-surface contact for pending rotations defaults to instant.

Exact point values remain tuning constants.

### Step 2: Add contact identity and gameplay events

**Status:** implemented on `development` as telemetry/event foundation only.
It does not award points or change health, falling, checkpoint or finish
behaviour. Stable block IDs are in level data, Ammo bodies carry user
indexes, contacts are aggregated by block, faces are classified from
block-local normals with confidence, pre-step velocity/speed and closing
speed are captured, and recent events/active contacts appear in the desktop
debug display.

- Assign stable IDs to player and block bodies.
- Track player/block contact begin and end.
- Aggregate contact points by pair and classify face with confidence.
- Capture pre-step linear/angular velocity and overall speed.
- Emit events such as `blockFaceContact`, `blockSeparated`, `impact`,
  `checkpointCrossed`, `fellOutOfWorld`, `topSurfaceContact` and `landed`.
- Add telemetry for recent events before awarding points.

This is the foundation for six-face exploration, impacts, landings, combos
and sound.

### Step 3: Add banked/unbanked score and combo state as testable logic

**Status:** implemented on `development` as testable logic plus desktop
debug SCORING telemetry. It does not yet award points from gameplay events or
change health, falling, checkpoint or finish behaviour. Fall penalty uses
banked score as “current score”, because unbanked points are lost separately
when the combo breaks. Passive/repeated events can be marked
`countsForMultiplier: false` and/or `extendsCombo: false` by later steps.

- Create a scoring module separate from rendering and Ammo.
- Accept scoring events with type, base points, block/face/checkpoint
  identity and time.
- Implement 0.6-second combo window, timer-expiry banking, 0.3-second
  deliberate stillness/stable-landing completion, falling break, trick-expiry
  loss, goal-completion banking, variety and uncapped multiplier starting at
  1 with +1 per subsequent active-gameplay trick.
- Keep banked score, unbanked base combo points, multiplier and level
  finalisation distinct.
- Unit-test combo sequences without needing a browser or physics world.

### Step 4: Make the player indestructible and change falling

**Status:** implemented on `development`. Health and falls statistic removed;
fall penalty applies through Step 3 scoring state; HUD score shows banked
score and can go negative; interim finish score is banked score plus existing
time bonus until Step 8/9 finalisation. Respawn lockout default is 0.8
seconds in `gameConfig.respawn.lockoutSeconds`.

- Remove health dependencies listed in the technical findings below.
- Remove falls as a displayed statistic.
- Apply `max(1000, 10% of current score)` fall penalty once; percentage and
  minimum debug-tunable.
- Break the combo and discard unbanked points.
- Preserve banked score and level progress through respawn.
- Respawn at the most recently passed checkpoint, restore thrust, keep timer
  running, reset pending rotation/contact state.
- Add central `Respawn` text during respawn lockout, disappearing when
  control returns; tune duration.
- Update HUD and messages, including negative banked score.

### Step 5: Add notifications and combo HUD

**Status:** implemented on `development` after Step 6.

- Add world-to-screen projection.
- Add pooled floating notifications with a visible cap and merging.
- Show pending rotation count during spinning.
- Add persistent banked score, unbanked combo points, multiplier and expiry
  indication.
- Make banking, breaking and trick-timer combo loss visually distinct.
- Test portrait, landscape and desktop layouts.

### Step 6: Implement rotation and airborne tricks

**Status:** implemented on `development` before Step 5.

- Add airborne/contact state.
- Integrate delta-quaternion rotation regardless of axis.
- Increment visible pending rotation count for each completed rotation.
- Add pending rotations to the combo on top-surface contact, ordinary
  checkpoint crossing or successful final completion.
- Handle reversal, multiple rotations, contact transitions and falling.

### Step 7: Implement face, impact and stable-landing awards

**Status:** implemented on `development` with playtest defaults in
`gameConfig.awards`.

- Use contact events from Step 2.
- Limit six-face scoring to normal blocks initially; exclude start, finish
  and checkpoint blocks.
- Add six-bit face masks, lenient face contact, top/side/bottom hierarchy
  and once-per-level face consumption.
- Record all-six-faces completion for final breakdown, not live combo.
- Add uncapped impact awards above a minimum threshold; bigger impacts award
  more and qualifying large impacts extend the combo.
- Add stable-landing detection with 0.3-second default stillness duration
  and debug-tunable thresholds; stable landing probably completes the combo.

### Step 8: Generalise checkpoints

**Status:** implemented on `development` with playtest defaults in
`gameConfig.checkpoints`.

- Give checkpoints IDs and explicit trigger volumes.
- Support all checkpoints required, in any order, with no optional
  checkpoints currently.
- Preserve fly-through behaviour and once-only scoring into the combo.
- Update respawn to the most recently passed checkpoint.
- Add segment crossing detection and crossing-point height/overall-speed
  sampling.
- Add uncapped centre-separation magnitude and overall-speed magnitude
  bonuses and multiplied goal time bonus; coefficients debug-tunable.
- Add visited-state visuals, chequered final checkpoint, clear early-final
  warning, and early-final termination with no score counted.

### Step 9: Add level modes, finalisation and records

**Status:** implemented on `development`, except repeatable level
load/unload with Three.js/Ammo disposal, which remains future engine work.

- Add validated level mode, version, time limit and fall-penalty percentage.
- Trick mode finalises on timer expiry, cannot end early voluntarily, and
  loses active unbanked combo points at expiry.
- Goal mode has a hard timer and finalises only on successful completion;
  active combo banks before final calculation.
- Add final score breakdown, including faces touched and all-six-faces
  completion where applicable.
- Add per-level/per-version local-storage records: highest final score,
  fastest goal time, best multiplied banked combo points, highest combo
  actions and highest banked multiplier from successful or finalised runs
  only; hide or mark old-version records `(old version)`.
- Add explicit game states and repeatable level load/unload.

### Step 10: Improve debug workflow

**Status:** implemented on `development`. Debug panel stays in same place
with Telemetry/Tuning buttons at top; tuning sliders cover thrust, combo,
stable landing, fall/respawn, impact, edge and checkpoint/time-bonus values;
minimum FPS removed; G pause/resume, H one-frame and J ten-frame advance
while paused at fixed 1/60 steps.

- Split desktop debug controls from telemetry.
- Consider removing minimum FPS from the performance section.
- Expose stable-landing, combo, scoring and respawn tuning values.
- Implement G pause/resume, with H one-frame and J ten-frame advance only
  while paused, using fixed simulation steps.

This step can be interleaved earlier if tuning is blocked by the current
debug interface, but it is not a prerequisite for the scoring model itself.

### Step 11: Tune and expand

- Playtest scoring values, 0.6-second combo window, 0.3-second stillness,
  uncapped multiplier, fall penalty and stable-landing thresholds.
- Check for farming loops and uncapped checkpoint/impact exploits.
- Consider the negative-score achievement.
- Consider sound effects driven by the same scoring events.

---


---

## Technical findings from the original investigation

### Health system and dependencies

**Current implementation:** health is a real gameplay system, not merely a
HUD decoration.

| Area | Current dependency |
| --- | --- |
| `public/js/gameConfig.js` | `player.health.initial`, `max`, `regenRate`, `collisionHealthLoss` |
| `public/js/newPlayer.js` | Stores `playerGraphics.health` on the Three.js mesh |
| `public/js/newPlayer.js` | `getHealth`, `setHealth`, `decreaseHealth`, `regenHealth` |
| `public/js/newPlayer.js` | `reset(position, resetMeters)` restores health and thrust together |
| `public/js/code.js` | Calls `newPlayer.regenHealth(deltaTime)` while running |
| `public/js/code.js` | `detectCollisions` reduces health for contact impulses above 250 |
| `public/js/code.js` | Treats `health <= 0` like falling out of the world |
| `public/js/hud.js` | Writes health bar width every frame |
| `public/js/cssSetup.js` | Health bar container/bar styles and `displayHealth` |
| `public/js/htmlSetup.js` | Health label, bar container and bar in player HUD |
| `public/css/game.css` | Mobile HUD grid positions health label and meter |
| `README.md` | Player-facing description would need updating if health is removed |

Health currently starts at 100, regenerates at 10 per second, and is reduced
by `10 * deltaTime` for each contact point whose applied impulse exceeds
250. Because the reduction is per contact point, a landing with four contact
points can lose health four times in one frame. Sustained contact above the
threshold can continue draining health. This is not a clean per-impact model
and should not be reused directly for impact scoring.

Removing health cleanly in a future task would involve:

1. Removing health configuration.
2. Removing health storage and accessor/mutator methods from `newPlayer`.
3. Separating thrust reset from the current combined `resetMeters` behaviour,
   or renaming that parameter to reflect thrust only.
4. Removing health regeneration from the main loop.
5. Removing health loss from collision detection and replacing it with
   scoring-event detection.
6. Removing `health <= 0` from fall/respawn handling.
7. Removing the health label/bar from desktop and mobile HUD layouts.
8. Removing health-specific CSS and `displayHealth`.
9. Checking tests and documentation for health references.

No other system appears to depend on health for movement, thrust, level
completion or physics. Removal is therefore feasible, but it touches config,
player state, main loop, collision handling, HUD generation, CSS and docs.

### Player reset, respawn and out-of-world handling

**Current implementation:**

- `resetLevel(startImmediately)` resets score, falls, timer, checkpoint
  state, collision impulse values and player position.
- `respawnPlayer()` resets the player to `respawnPosition`, restores health
  and thrust, snaps the camera, and sets a 0.3-second reset grace period.
- The initial respawn position is the level spawn.
- Reaching the intermediate checkpoint changes `respawnPosition` to above
  that checkpoint block.
- Falling is detected when `playerPosition.y < -14`, using the global
  `gameConfig.player.movement.fallY`.
- Health reaching zero uses the same path as falling.
- A fall increments `gameState.falls`, adds five seconds to elapsed time,
  and either respawns or times out if the penalty exhausts the timer.
- Score is not preserved through a fall in any meaningful sense today,
  because score remains zero until the finish calculation.
- Manual restart calls `resetLevel(true)` and therefore resets score and
  falls.

Repeated penalties from one fall are mostly avoided because respawn happens
immediately in the same frame and the reset grace period suppresses
finish/fall checks for 0.3 seconds. However:

- The grace period only counts down while `gameState.gameRunning` is true.
- The fall threshold is a single global Y value, unsuitable for levels with
  lower sections, pits with floors, or large vertical drops.
- There is no explicit `falling`, `respawning` or `outOfWorld` state.
- There is no event that scoring, sound or combo systems can subscribe to.
- Respawn always restores thrust as well as health. Thrust restoration is
  also the agreed initial rule under the new design; health restoration
  disappears with health removal.

For the agreed system, respawn must preserve banked score and level
progress, discard unbanked combo points, apply the level's percentage/fixed-minimum fall penalty
once, restore thrust, keep the timer running, and reset pending rotation and
contact state. A level-defined fall boundary or fall volumes should replace
the assumption of one global Y threshold for future levels.

### Collision detection and Ammo.js information

**Current implementation:** `detectCollisions(deltaTime)` runs after
`physicsWorld.stepSimulation`. It scans every dispatcher manifold and every
contact point, records the maximum applied impulse, and applies health loss
for impulses above 250.

It currently ignores:

- Which bodies collided.
- Which block was contacted.
- Contact normal.
- Contact position.
- Contact distance/penetration.
- Whether contact has just begun or ended.
- Player velocity before the physics step.
- Relative velocity at the contact point.
- Contact face.
- Whether multiple points belong to the same impact.

#### Ammo.js API investigation

The bundled Ammo.js build exposes the information needed for a proper
contact-event system:

- `dispatcher.getNumManifolds()`
- `manifold.getBody0()` and `manifold.getBody1()`
- `manifold.getNumContacts()`
- `manifold.getContactPoint(index)`
- `point.getAppliedImpulse()`
- `point.getDistance()`
- `point.getPositionWorldOnA()` and `point.getPositionWorldOnB()`
- `point.get_m_localPointA()` and `point.get_m_localPointB()`
- `point.get_m_normalWorldOnB()`
- `body.getLinearVelocity()` and `body.getAngularVelocity()`
- `body.getWorldTransform()`
- `body.getUserIndex()` / `setUserIndex()`
- `body.getUserPointer()` / `setUserPointer()`
- `Ammo.getPointer(body)` for stable body identity during a run

A small Node investigation using the bundled Ammo.js confirmed that a falling
box produced four contact points with body identity, world positions, local
points, distance, normal and applied impulse. In that test, the ground was
body 0, the player was body 1, and `m_normalWorldOnB` pointed downwards for a
player landing on top of the ground. Normal orientation must therefore be
interpreted relative to body order; it should not be assumed to point out of
the block surface without checking which body is A and which is B.

The bundled binding does not appear to expose contact lifetime or lateral
impulse accessors. Contact begin/end and duration should be derived by
comparing contact sets between physics steps.

#### Identity gap

Block meshes currently have `mesh.userData.block`, and block physics bodies
are stored in `levelBlock.physicsBody` and `mesh.userData.physicsBody`.
However, the Ammo bodies themselves have no stable block ID or user index.
The player mesh similarly points to its physics body, but the body does not
identify itself as the player.

A contact system should assign stable IDs, for example:

- Player body: a reserved user index or an entry in a body-pointer map.
- Block bodies: level block ID or index.
- Runtime block record: definition, mesh, physics body, type and behaviour
  state.

Without identity, block-specific scoring, underside detection, variety
tracking and contact begin/end events cannot be implemented reliably.

#### Contact events

A future contact layer should aggregate raw Ammo points into gameplay events:

- One event per player/block pair entering contact.
- Contact face or faces involved.
- Maximum and/or total impulse as impact evidence.
- Pre-step relative velocity at the contact point.
- Normal closing speed.
- Contact position.
- Separation event when the pair is no longer in contact.
- Separation state for contact begin/end. Face points themselves are once
  per block face per level, so cooldowns are mainly for impact/recovery or
  other repeatable events, not face farming.

Manifolds can exist with zero contact points, and contact points can appear,
disappear or move between steps. Scoring must therefore be based on derived
pair/face state, not raw point count.

### Impact severity

Impact severity can be calculated more reliably than the current health
model, provided velocity is captured before the physics step.

Useful measures include:

- Player linear velocity before impact.
- Block linear velocity before impact, important for future moving blocks.
- Angular velocity and contact-point offset, giving velocity at the contact
  point rather than only centre-of-mass velocity.
- Relative velocity projected onto the contact normal: normal closing speed.
- Tangential relative speed for glancing impacts.
- Aggregated applied impulse after the step.
- Change in player velocity across the step.

Applied impulse alone is not ideal:

- It depends on player mass, currently 100.
- It is distributed across contact points.
- It can remain significant during sustained contact.
- It is affected by restitution, friction, solver behaviour and timestep.
- The current threshold of 250 was chosen for health loss, not scoring.

A scoring formula should probably use normal closing speed as the primary
measure, with impulse as supporting evidence or a sanity check. Whether
impact awards use debug-tunable thresholds and an unbounded formula above
the minimum; normal landings should not trigger impact scoring.

The player controller overwrites horizontal velocity while input is held and
raises upward velocity while thrusting. Impact calculations and recovery
detection must account for the fact that player velocity is not purely the
result of external physics forces.

### Player rotation and completed-rotation detection

**Current implementation:**

- Ammo rigid-body rotation is copied to the Three.js mesh quaternion after
  each physics step.
- `newPlayer.getRotQuaternion()` exposes the current quaternion.
- `newPlayer.getEulerAngles()` exposes Euler angles for debug display.
- Angular velocity is available from Ammo, but `newPlayer` has no public
  angular-velocity getter.
- There is no airborne state, rotation accumulator or trick state.

Euler angles are unsuitable as the primary completed-rotation detector:

- They wrap at boundaries.
- They suffer from axis coupling and gimbal-related discontinuities.
- A 360-degree rotation returns to approximately the same Euler values.
- Rocking back and forth could be mistaken for progress if only absolute
  angle change is accumulated.

A robust approach is to integrate orientation change over time:

1. Store the previous quaternion.
2. Calculate the delta quaternion for each physics step or frame.
3. Convert the delta to axis and signed angle, ensuring quaternion sign
   continuity.
4. Accumulate signed rotation regardless of axis, while retaining enough
   axis information to detect reversal and avoid double-counting.
5. Track airborne/contact state separately.
6. Increment a visible pending rotation count when accumulated rotation
   crosses each full-turn threshold.
7. Convert pending rotations into combo points on top-surface contact,
   ordinary checkpoint crossing, or qualifying successful final-checkpoint
   finish. They bank only when the combo completes, except that successful
   goal completion banks the combo before finalisation.
8. Discard pending rotations on falling out of the world.

Because completed rotations count regardless of axis, elaborate flip/roll/yaw
classification is not required. The technical challenge is defining a total
rotation measure for free 3D tumbling that is understandable, increases
quickly during fast spinning, decreases or cancels on reversal, and does not
double-count orientation changes caused by contact jitter. A delta-quaternion
angle accumulator is the starting point, but it needs playtesting against
tumbling around changing axes.

Respawn and level reset must clear pending rotation. Stable landing banks
pending rotations into the combo. Ordinary checkpoint crossing adds pending
rotations to the combo. Top-surface contact also adds them; stable landing
probably completes and banks the combo immediately. Exact contact transition
rules still need playtesting.

### Block contact and contact-face identification

**Current implementation:** blocks are static Ammo box bodies with known
position, size, thickness, type and optional X/Z rotation. The geometric
`getBlockAtPosition` query only determines whether the player's centre is
within a block's X/Z footprint and close above its top surface. It cannot
identify side or underside contact.

With contact identity and normals, face identification is feasible:

1. Identify the block body from the manifold.
2. Determine whether the block is body A or body B.
3. Read the contact normal and orient it consistently relative to the block.
4. Transform the normal into block-local space using the inverse block
   rotation.
5. Choose the dominant local axis:
   - Local `+Y`: top face.
   - Local `-Y`: underside.
   - Local `±X` or `±Z`: side face.
6. Alternatively, compare the local contact point with block half-extents to
   determine which face is closest.

Normal-based classification is likely more robust for angled blocks, but
edge and corner contacts can produce diagonal normals. The scoring rules
should allow an `edge` or `corner` classification rather than forcing every
contact into a face category.

Distinct block interaction scoring also needs:

- Stable block IDs.
- Contact begin/end tracking.
- A six-bit scored-face mask per block for the level.
- A once-only all-six-faces completion flag per block.

#### Edge and corner reliability

A small investigation with the bundled Ammo.js tested top-centre, top-edge,
top-corner, side and underside contacts. In each case the contact normal was
axis-aligned and identified the approached face, while local contact points
could sit exactly on an edge: for example, a top-edge contact had local
coordinates at both the block's top and side extents, and a side contact had
points at the side and top extents. Local position alone is therefore
ambiguous at edges and corners; the normal resolved which face was being
contacted in those tests.

That does not make every edge contact unambiguous. A slab striking exactly on
an edge, rolling over a corner, or contacting two faces at once can produce
diagonal normals, changing normals, or separate contact points belonging to
different faces. A reliable classifier should therefore:

1. Transform the contact normal into block-local space and use its dominant
   axis/sign as the primary face signal.
2. Use the local contact point, normalised by block half-extents, as a
   secondary signal.
3. Aggregate all contact points for the player/block pair, weighted by
   impulse or penetration, rather than trusting one point.
4. Require a confidence margin between the dominant and second axis. If the
   margin is too small, classify the contact as edge/corner/ambiguous and do
   not set a face bit yet.
5. Allow two clear face classifications from the same contact period when
   the slab genuinely contacts two faces, but do not infer both faces from
   one ambiguous diagonal normal.
6. Use hysteresis over consecutive physics steps so a face does not flicker
   between adjacent classifications while rolling over an edge.
7. Set a face bit only on a clear classification. Ambiguous contact can
   still count as an impact or combo-extending event without awarding face
   points.

This is important because face points are once per level: a false edge
classification would permanently consume the wrong face and could award or
block the all-six-faces bonus incorrectly.

### Stable landing detection

**Current implementation:** grounded state is a heuristic in
`newPlayer.move`:

- The player's centre must be over a block footprint.
- The player's feet must be close to the calculated top surface.
- Vertical velocity must be no more than 1.0.
- The grounded timer is refreshed to 0.12 seconds.

This is used for movement damping and checkpoint activation. It is not proof
of Ammo contact, does not identify the contacted block or face, and cannot
recognise side or underside landings.

Stable landing detection requires new functionality:

- Contact pair and face identity.
- Contact normal relative to gravity and player orientation.
- Player up vector derived from quaternion.
- Linear and angular velocity thresholds.
- Sustained-contact timer.
- Separation/reset rules.
- Distinction between resting, sliding, tipping and momentary impact.

Side landing is physically plausible because the slab has distinct top,
bottom and side faces, but stability will depend on friction, centre of
gravity, block angle and player input. It should be prototyped and tuned
rather than assumed to occur naturally at a useful frequency.

The thresholds should be exposed as desktop debug controls during tuning:
minimum stable-contact duration, maximum linear velocity, maximum angular
velocity, orientation tolerance, contact-normal tolerance and brief
contact-loss allowance. No final values are decided here.

### Checkpoint crossing, height and velocity

**Current implementation:**

- There is one intermediate checkpoint block and one finish block in level 1.
- `gameState.checkpointReached` is a single boolean.
- Only the first checkpoint can activate; additional checkpoints would be
  ignored until level reset.
- Intermediate checkpoint activation requires the geometric block query and
  grounded heuristic.
- Finish activation requires only the geometric block query.
- The finish has a translucent beacon; the intermediate checkpoint does not.
- There is no checkpoint ID, crossing direction, crossing time, height or
  speed record.
- Player position is available through `getPosVector()`.
- Player linear velocity exists in Ammo but has no public `newPlayer`
  getter.

Height and speed scoring are feasible after adding:

- Checkpoint definitions with IDs and trigger volumes.
- Previous and current player positions, so crossing can be tested as a
  segment rather than only a point in a volume.
- Player linear velocity getter.
- Magnitude of vector separating checkpoint and player centres at
  qualifying geometry crossing.
- Overall speed: magnitude of velocity vector.
- Once-only visited/scored state per checkpoint.

Segment-based crossing detection is preferable for high-speed fly-throughs,
because a point-in-volume test can miss a player who passes through a thin
volume between frames. The current finish volume is generous, but a future
gate may not be.

The agreed design adds further requirements: all checkpoints required, in
any order, once-only scoring into the unbanked combo, uncapped
centre-separation magnitude and overall-speed bonuses multiplied on banking, a
multiplied goal-level time bonus, respawn updating to the most recently
passed checkpoint, visible visited-state changes, a visually distinct
chequered final checkpoint, and early final-checkpoint entry terminating the
go with no score counted. Height and overall speed should be sampled at the
interpolated crossing point. Uncapped bonuses and uncapped multiplier make
tunnelling, measurement timing and physics exploits more consequential, as
discussed in the design document checkpoint section.

### Existing scoring, timer, completion and HUD

**Current implementation:**

- Level 1 has a 75-second time limit.
- `gameState.score` starts at zero and remains zero during play.
- On finish, score is calculated as:

  ```text
  max(0, round(timeRemainingSeconds * 10) - falls * 50)
  ```

- On timeout, `gameOver` is set and score is not finalised from tricks,
  because there are no trick points.
- Falls add a five-second time penalty and also subtract 50 points each in
  the finish calculation.
- HUD shows health, thrust, score, level, time left and falls.
- HUD values and bars are written every frame.
- Completion message shows time, falls and score.
- Timeout message shows falls.
- There is no live score accumulation, combo state, best combo, trick
  notification or score-event history.

The existing score field and HUD element can be reused as banked score, but
the model needs a separate unbanked combo value, live event-based
accumulation, negative-score display, and level-specific finalisation. The
current `Math.max(0, ...)` completion calculation conflicts with the agreed
decision that scores may go below zero.

Falls are not to be tracked as a separate statistic, so the falls HUD element
and completion/timeout messages should be removed or replaced. If health is
removed, the mobile HUD grid also needs rebalancing so thrust, banked score
and unbanked combo points remain prominent.

### Supporting the two level types

**Current implementation:**

- `levels.js` contains one plain-data level definition.
- A level has number, name, time limit, spawn and blocks.
- `levels.getLevel` silently returns level 1 for unknown levels.
- `newGround` creates level graphics and physics once at startup.
- There is no level unload/reload, disposal, level selection or runtime block
  lifecycle.
- Game state uses booleans: `preGame`, `gameRunning`, `levelComplete` and
  `gameOver`.
- Finish and timeout behaviour are hard-coded in `code.js`.

A minimal future level definition could add fields such as:

```js
{
    mode: 'trick' | 'goal',
    timeLimitSeconds: 75,
    spawn: {x: 0, y: 2, z: 0},
    fallPenalty: {percent: 10, minimumPoints: 250},
    checkpoints: [
        {
            id: 'checkpoint-1',
            position: {x: -2, y: 5, z: -45},
            radius: 4,
            respawn: {x: -2, y: 5, z: -45},
            required: true,
        },
    ],
    finishCheckpointId: 'finish',
    blocks: [],
}
```

That example is illustrative, not a settled format.

The two modes can share most systems:

- Player movement and physics.
- Contact events.
- Trick detection.
- Score accumulation.
- Combo state.
- Fall penalty and respawn.
- Notifications and HUD.

They differ mainly in finalisation:

- Trick mode is time-limited, cannot be ended early voluntarily, and
  finalises on timer expiry.
- Goal mode has a hard time limit and finalises successfully only when all
  required checkpoints have been visited and the final checkpoint is
  reached.
- Goal mode awards a time bonus on successful completion.

A full framework should wait for level loading/unloading and explicit game
states. However, the scoring system should be designed so that finalisation
is a separate function rather than being embedded in finish-block detection.

### Trick notifications and rendering

**Current implementation:**

- Three.js renders the scene through a perspective follow camera.
- HUD and message elements are DOM elements positioned over the canvas.
- `gameCamera` owns the camera privately and exposes position/look-at
  helpers, but no world-to-screen projection helper.
- HUD and debug DOM are updated every frame.
- There is no notification pool, floating text system or sprite text system.

#### DOM overlay notifications

This is the most practical first approach:

1. Create a notification layer inside `gameArea`.
2. Pool a small number of notification elements.
3. On a scoring event, store its world position and text.
4. Each frame, project the world position through the camera.
5. Position the element with CSS `transform`.
6. Drift and fade it over its lifetime.
7. Hide and reuse the element.

Advantages:

- Crisp text.
- Easy styling and accessibility.
- No texture generation.
- Works with existing HUD architecture.
- Small numbers of elements should be efficient.

Risks:

- Updating many DOM elements every frame could cause layout/paint cost.
- Notifications can overlap HUD or touch controls.
- Projected positions need clamping or hiding when behind the camera.

Mitigations:

- Pool elements.
- Cap visible notifications.
- Use `transform` and `opacity` only.
- Set `pointer-events: none`.
- Merge repeated events.
- Update only active notifications.

#### World-space sprites or meshes

Three.js sprites with canvas textures could place text in the 3D scene, but
they introduce texture creation/disposal, scaling, occlusion and readability
issues. They are not necessary for the first implementation.

#### Recommendation

Use DOM notifications projected from world positions, plus a persistent combo
HUD element and main score. Add a `gameCamera.projectToScreen` helper rather
than exposing the camera object broadly.

---

## Feasibility by scoring category

| Category | Already supported | New functionality required | Main challenge |
| --- | --- | --- | --- |
| Rotation tricks | Quaternion, free angular physics, angular velocity in Ammo | Airborne state, delta-quaternion integration, pending rotation count, landing conversion | Counting free 3D tumbling regardless of axis without reversal farming or double-counting |
| Six-face exploration | Ammo manifolds, normals and local contact points | Block IDs, face classifier, six-bit mask per block, completion flag | Edge/corner ambiguity and false once-per-level face consumption |
| Side landing | Player quaternion, contact normal available | Stable-contact timer, debug-tunable orientation/velocity thresholds | Distinguishing stable rest from momentary impact |
| Checkpoint height/velocity | Player position, finish volume, velocity in Ammo | Checkpoint IDs/volumes, velocity getter, crossing segment, visited state | Uncapped-bonus exploits, tunnelling and crossing-point measurement |
| Impacts | Applied impulse already scanned | Pre-step velocity, contact identity, aggregation, combo extension | Avoiding per-point/per-frame scoring |
| Recovery bonus | Respawn and movement state | Impact threshold and not-falling recovery rule | Defining impact severity and farming limits |
| Falling penalty | Fall detection and respawn | Banked/unbanked score, `max(1000, 10% current score)`, combo break | Current-score definition; global fall threshold |
| Combos | Timer and score fields | Scoring events, 0.6s window, 0.3s stillness, multiplier starts 1 and +1 per subsequent active-gameplay trick | Passive/repeated event farming |
| Notifications | DOM HUD and follow camera | Projection helper, pooled notification layer, banked/unbanked display | Overlap and DOM update cost |
| Trick levels | Timer and timeout state | Mode definition and score finalisation | Active combo is lost at expiry; level lifecycle |
| Goal levels | Finish volume and completion state | Required checkpoints in any order, early-final termination, time bonus | Warning presentation; hard-timer failure |
| Records | Level number/name only | Stable level ID/version, local-storage records | Successful-run association and old-build display |
| Debug split | One desktop debug HUD with thrust sliders and telemetry | Separate controls/telemetry; remove min FPS and low-value player/movement/camera sections | Layout and input focus |
| Pause/frame step | `pausePhysics` flag exists but is unused | G pause/resume; H/J only while paused; fixed-step simulation | Advancing all gameplay timers/events consistently |

---

## Bugs, contradictions and architectural limitations

These are documented for future work. They were not fixed in this task.

1. **Intermediate checkpoint is not a general fly-through trigger.** It
   requires the grounded heuristic.
2. **Only one checkpoint can activate.** `checkpointReached` is a single
   boolean, incompatible with multiple required checkpoints in any order.
3. **Finish detection is geometric, not contact-based.** This enables
   fly-through completion, but the volume is implicit rather than defined as
   a checkpoint gate.
4. **Health loss is per contact point and frame-scaled.** It is unsuitable as
   an impact-scoring model.
5. **Score is overwritten at finish and clamped at zero.** This conflicts
   with live banked/unbanked scoring and negative scores.
6. **Timeout does not finalise a score.** Trick levels need a different
   timeout path. Active unbanked combo points are lost at trick expiry.
7. **Fall handling increments falls and adds a time penalty.** This conflicts
   with percentage/fixed-minimum score penalty, combo breaking, no fall
   statistic, thrust
   restoration and timer continuing during respawn.
8. **Global fall Y threshold.** Future levels may need fall volumes or
   level-specific boundaries.
9. **Grounded detection is a top-surface heuristic.** It cannot support side
   landings, underside contact or reliable airborne state.
10. **No block identity on Ammo bodies.** Contact scoring cannot yet tell
    which block or face was hit.
11. **No public player velocity getters.** Checkpoint velocity, impact and
    recovery systems need linear and angular velocity access.
12. **No explicit game-state machine.** Boolean combinations will become
    harder to reason about with trick/goal modes, pause and finalisation.
13. **No level unload/reload lifecycle.** Multiple levels, modes, face masks,
    checkpoint state and records need repeatable creation and disposal.
14. **HUD/debug DOM updates every frame.** Notification, combo and telemetry
    displays should avoid adding unnecessary layout work.
15. **Unknown levels silently fall back to level 1.** Level mode, fall
    penalty, checkpoint and record data should be validated rather than
    silently substituted.
16. **Debug controls and telemetry are combined.** Thrust sliders sit in the
    same desktop debug HUD as tables and FPS history; splitting them is a
    future workflow improvement.
17. **`pausePhysics` is not a pause system.** It is never set and would not
    pause timers, combo expiry, notifications or camera behaviour.

Potential design contradictions needing resolution are not hidden in the
implementation list; they are recorded as open questions in the outstanding-questions document. The
most important are passive/repeated events inflating the uncapped multiplier,
combo-window/stillness tuning, checkpoint bonus coefficients and impact
thresholds/formula. Step 1 defaults are now sufficient to start Step 2 and
Step 3 if values are parameterised.

---


## Historical note

The technical findings above came from the original combined
`archive/GAMEPLAY_AND_SCORING.md` investigation. Some statements describe the code
before Step 2; where Step 2 changed the position, the tracker and Step 2
status above take precedence.
