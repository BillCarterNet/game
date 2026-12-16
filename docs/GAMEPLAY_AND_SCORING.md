# Gameplay Direction and Scoring System

**Status:** Living design and investigation document  
**Last updated:** 16 December 2026  
**Scope of this document:** Design direction and technical investigation only.
The scoring system described here has not been implemented yet.

This document uses four labels:

- **Agreed direction** — a design decision Bill has stated.
- **Proposal** — an idea to prototype or discuss; not yet settled.
- **Open question** — a decision that still needs to be made.
- **Current implementation** — what the code does today.

Exact point values, combo timings and multipliers are deliberately not settled
in this document. The examples are illustrative.

---

## 1. Core gameplay philosophy

### Agreed direction

Block should evolve towards an arcade-style physics game that rewards:

- Tricks.
- Experimentation.
- Skill.
- Risk-taking.
- Interesting interactions with blocks and the environment.
- Chaining actions into combos.
- Recovering from chaotic or apparently disastrous situations.

The player is a robust physical object to throw around the level, not a
fragile character who must avoid contact. Collisions should generally be
opportunities to score, not mistakes that damage the player.

### Indestructible player

**Agreed direction:** the player should be indestructible.

- Impacts never reduce health.
- Impacts never destroy the player.
- Impacts never end a run by themselves.
- Hard impacts may score points.
- Recovering and continuing after a large impact may score additional points.

The current health system should therefore be removed in a later
implementation task, after its dependencies have been replaced or removed
cleanly. It has not been removed as part of this investigation.

### Falling out of the world

**Agreed direction:** falling out of the playable world should not end the
level or the run.

**Current thinking:** falling out of the world applies a score penalty, the
player is returned to an appropriate respawn position, and play continues.

**Agreed direction:** do not introduce or retain a fall counter as a separate
statistic unless a compelling gameplay reason emerges. The current fall count
is therefore a candidate for removal along with health.

The following remain **open questions**:

- Should the penalty be fixed, proportional to score, or something else?
- Can the score go below zero?
- Does falling break a combo?
- Does the timer keep running during respawn?
- Is thrust restored on respawn?
- Is the respawn point always the start or latest checkpoint, or could some
  levels define another recovery point?
- Should there be a brief control lockout or visual transition after respawn?

---

## 2. Level types

Two level types are proposed. This is a design direction, not yet a full
level-type framework.

### 2.1 Trick / time-based levels

**Proposal:**

- No required destination or finish checkpoint.
- The player performs tricks and accumulates points within a time limit.
- The player is free to experiment with the physics and environment.
- Falling out of the world applies the agreed penalty and respawns the
  player; it does not end the level early.
- The score is finalised when the timer expires.

Open questions:

- Can the player finish early voluntarily?
- Does reaching some optional target add time or points?
- Are checkpoints present as scoring gates or respawn points even though
  there is no finish?
- Is there a target score, medal thresholds, or only a personal best?

### 2.2 Goal-based levels

**Proposal:**

- The level has an end checkpoint that must be reached for the score to
  count.
- The player accumulates trick and interaction points during the level.
- Intermediate checkpoints may award points and/or update the respawn point.
- The score is finalised when the end checkpoint is reached.
- Falling out of the world applies a penalty and respawns the player; it
  does not automatically invalidate the run.

**Agreed direction:** checkpoints, including the end checkpoint, can be
reached by flying through them. The player must not be required to land on a
checkpoint.

Open questions:

- Is there also a time limit in goal-based levels?
- If there is a time limit, does expiry invalidate the score, finalise the
  score reached so far, or merely stop a time bonus?
- Is there a time bonus in addition to trick points?
- Must intermediate checkpoints be visited in order?
- Can a checkpoint award points more than once?
- Does passing a checkpoint always update the respawn point, or are scoring
  checkpoints and respawn checkpoints separate concepts?

### 2.3 Important current-code clarification

The current finish block can already be triggered by flying through the
geometric volume above it. The current intermediate checkpoint is more
restrictive: it also requires the player's grounded heuristic to be active.
That heuristic can be satisfied while moving slowly close to the surface, but
it is not a general fly-through volume at any height or speed.

Preserving and generalising fly-through checkpoint behaviour therefore
requires a deliberate checkpoint-volume implementation. It should not be
assumed that the current intermediate checkpoint already behaves exactly like
the finish.

---

## 3. Proposed scoring categories

All categories in this section are **proposals**. None should be implemented
as isolated point increments scattered through the physics loop. They should
emit scoring events into a common scoring/combo system, described in
section 7.

### 3.1 Tricks and rotation

Possible awards:

- Completed 360-degree rotation.
- Additional reward for multiple rotations in one airborne period.
- Combinations of rotations with block contact, checkpoint crossings,
  impacts or unusual landings.
- Possibly named tricks based on rotation axis and direction.

Design requirements:

- Do not award points repeatedly for partial rotations.
- Do not award points per physics frame.
- Reversing a rotation should reduce or cancel accumulated rotation rather
  than allowing the player to farm by rocking back and forth.
- A rotation should normally be completed while airborne, or the rules for
  rolling rotations on a surface should be defined explicitly.
- The same completed rotation should be awarded once.
- Multiple rotations should be recognised as a sequence, not as unrelated
  frame-by-frame events.

Open questions:

- Which axes count as flips, spins or rolls?
- Does a 180-degree flip that lands upside down count as a trick, a landing,
  or both?
- Because the player is a square slab, is a 180-degree yaw rotation visually
  or mechanically distinct enough to score?
- Must the player land successfully for rotation points to count, or are they
  banked immediately?
- Does contact with a block end the airborne trick, extend it as a combo, or
  start a new trick sequence?

### 3.2 Block interaction

Possible awards:

- First contact with a distinct block.
- Contact with several different blocks in one combo.
- Contact with the underside of a block, with a larger bonus than ordinary
  contact.
- Contact with a side face.
- Creative or unusual interactions, such as bouncing from one block to
  another or using a block to redirect a fall.

Design requirements:

- A distinct contact event is not the same as every Ammo contact point.
- Resting or sliding contact should not repeatedly award points.
- Leaving and re-contacting the same block may score again only after a
  meaningful separation and/or cooldown.
- Variety should be rewarded more than repeatedly tapping the same face of
  the same block.

Open questions:

- Does every block have a base contact value, or only special interactions?
- Are start/checkpoint/finish blocks excluded from ordinary contact points?
- Does contact need a minimum impact speed?
- How long must the player be separated before the same block can score
  again?

### 3.3 Landing

Possible awards:

- Stable landing on the side of a block.
- Stable upside-down landing.
- Landing on a narrow or angled surface.
- Landing after a rotation, large drop, bounce or checkpoint crossing.

A landing should be stable, not merely a momentary collision. A future
implementation should require some combination of:

- Sustained contact for a short period.
- Player orientation within a defined range.
- Linear velocity below a threshold.
- Angular velocity below a threshold.
- The contact normal supporting the player in the claimed orientation.

The exact duration and thresholds are tuning decisions, not settled here.

Open questions:

- Does the player need to remain stable until input is released?
- Can a side landing score if the slab then tips onto its top or bottom?
- Does sliding while stable count?
- Are landings on slippery or bouncy blocks worth more?

### 3.4 Checkpoints

**Agreed direction:** preserve fly-through checkpoint behaviour.

Possible scoring factors:

- Height when passing through the checkpoint.
- Speed when passing through the checkpoint.
- Direction or angle of approach.
- Rotation or combo state when crossing.
- Passing through the centre rather than the edge, if a defined gate volume
  makes that measurable.

Height and speed bonuses need caps or diminishing returns so that one
checkpoint cannot dominate the score or encourage a single repetitive
strategy.

Open questions:

- Is height measured from the block top, checkpoint centre, or a defined
  gate?
- Is total speed rewarded, or only speed in the intended direction?
- Can a checkpoint be crossed backwards for points?
- Does an intermediate checkpoint update respawn even if crossed at high
  speed or from an unusual direction?

### 3.5 Impacts

**Agreed direction:** replace health damage with impact scoring. The player
is indestructible.

Possible awards:

- Hard landing.
- High-speed collision with a block.
- Particularly impressive impact.
- Recovery and continuation after a large impact.
- Impact followed by a rotation, bounce, checkpoint or stable landing as
  part of a combo.

Impact scoring must be event-based and capped. It must not reward every
contact point or every frame of sustained contact. It also needs protection
against farming by repeatedly dropping a short distance onto the same block.

Open questions:

- Is impact severity based mainly on normal closing speed, applied impulse,
  or a combination?
- Does a glancing impact score differently from a head-on impact?
- What counts as recovery: remaining in the world, regaining control,
  landing stably, or performing another scoring action within a window?
- Should very large impacts have diminishing returns beyond a cap?

### 3.6 Falling penalties

**Proposal:** falling out of the world subtracts points and respawns the
player.

Options to evaluate:

1. **Fixed penalty**
   - Easy to understand.
   - Predictable.
   - May be trivial late in a high-scoring run or harsh at the start.

2. **Proportional penalty**
   - Scales with current score.
   - Keeps risk meaningful throughout a run.
   - Can feel punitive and is harder to communicate quickly.

3. **Hybrid penalty**
   - A fixed minimum plus a small percentage, with a cap.
   - More tuning complexity.

4. **Combo-only penalty**
   - Falling breaks the combo but does not subtract banked score.
   - This conflicts with the current thinking that there should be a score
     penalty, unless combined with one of the options above.

This remains an **open design decision**.

---

## 4. Combos and chaining tricks

### Agreed direction

The game should explore a combo system that recognises a sequence of scoring
events rather than treating every trick as unrelated.

Example sequence:

1. Complete a 360-degree rotation.
2. Hit the underside of a block.
3. Bounce off another block.
4. Fly through a checkpoint.
5. Land on the side of a block.

The sequence could award the individual trick points plus combo or multiplier
bonuses.

### Combo window

**Proposal:**

- A scoring event starts or extends a short combo timer.
- Another scoring event before expiry extends the combo.
- If no scoring event occurs before expiry, the combo ends.
- The HUD communicates both the multiplier and time remaining.

Exact window length is not settled. It may need to differ by event type; for
example, a long airborne rotation should not necessarily cause a combo to
expire before the player has a chance to land.

### Variety bonus

**Proposal:**

- Different trick types in one combo are worth more than repeating the same
  trick.
- Repeated identical events have diminishing returns.
- Contacting different blocks or faces counts towards variety.
- The system should encourage experimentation rather than finding one
  repeatable farming loop.

Possible implementation concepts:

- Track the set of trick types in the current combo.
- Track recently scored block/face combinations.
- Apply a repeat factor that recovers after other actions or after the combo
  ends.

### Multipliers

**Proposal:**

- Sustaining a combo increases a multiplier.
- The multiplier is capped to prevent runaway scoring.
- The cap and growth rate are tuning values.

Open questions:

- Does the multiplier apply to each event as it happens, or is a combo bonus
  calculated when the combo ends?
- Are points banked immediately or only when the combo ends successfully?
- If points are not banked until combo end, what happens on falling or timer
  expiry?
- Does the multiplier increase by event count, variety, elapsed combo time,
  or total base points?

Immediate banking with a multiplier applied per event is simpler to explain
and less punishing. Deferred banking creates more risk but can make falling
feel like losing progress rather than merely receiving a penalty. This needs
a design decision before implementation.

### Risk and recovery

Open questions:

- Does falling out of the world break a combo?
- Does a large impact preserve, extend or break a combo?
- Does recovering from a large impact itself count as a scoring event that
  extends the combo?
- Does ordinary resting contact end an airborne combo, or only start the
  expiry timer?
- Does respawning reset rotation and contact state even if banked score is
  preserved?

**Proposal:** ordinary collisions should not automatically break a combo,
because collisions are central to the intended gameplay. Falling is the more
natural combo breaker, but that is not yet settled.

---

## 5. Trick notifications and scoring feedback

### Agreed preference

Scoring should feel immediate and satisfying. The current preference is a
hybrid presentation:

1. Temporary floating notifications close to the player for individual
   tricks.
2. A dedicated HUD element for the current combo and multiplier.
3. A persistent main score.

Examples:

- `360 ROTATION +200`
- `UNDERSIDE HIT +150`
- `SIDE LANDING +400`
- `COMBO x2`

### Floating notifications

**Proposal:**

- Appear close to the player in screen space.
- Drift gently downwards or move subtly.
- Fade away after a short period.
- Show trick name and points awarded.
- Stack or offset multiple notifications so they remain readable.
- Do not obscure the player, landing area or touch controls.

### Combo display

**Proposal:**

- Show current combo count and/or multiplier.
- Show expiry through a shrinking bar, fading, pulsing, or another clear
  indicator.
- Optionally show best combo in the current run or level.

### Main score

**Proposal:**

- Accumulated score remains visible independently of notifications.
- Score changes should be readable without relying only on floating text.
- Best combo or another record may be shown if it does not clutter the HUD.

### Frequent events

The presentation layer needs limits:

- Maximum number of simultaneously visible notifications.
- Merge repeated identical events where appropriate.
- Replace or summarise low-value events when higher-value events occur.
- Avoid spawning a DOM element for every physics contact.
- Keep notifications away from the mobile joystick and thrust button.

No HUD redesign is part of this investigation task.

---

## 6. Score and level completion rules

### Proposed rules

| Situation | Trick level | Goal-based level |
| --- | --- | --- |
| Timer expires | Finalise score | Open question: invalidate, finalise, or stop time bonus |
| End checkpoint reached | Not applicable | Finalise score |
| Intermediate checkpoint | Optional scoring/respawn gate | Points and/or respawn update |
| Fall out of world | Penalty, respawn, continue | Penalty, respawn, continue |
| Large impact | Possible points, no damage | Possible points, no damage |
| Manual restart | Reset run score | Reset run score |

### Agreed direction

- Falling does not automatically end the level.
- Respawning after a fall should not erase accumulated score.
- Collisions and impacts do not cause health loss or destruction.
- Goal-based score counts only when the end checkpoint is reached.
- Trick-level score is finalised when the timer expires.

### Ambiguities to resolve

- Does a goal-based level have a hard time limit?
- Is there a separate time bonus, or is speed rewarded only through
  checkpoint/combo mechanics?
- Can score go negative?
- Are combo points banked immediately?
- Does falling break a combo in addition to subtracting points?
- Does respawn restore thrust?
- Does the timer pause during respawn or combo expiry?
- Are best scores stored per level and level type?
- Does manual restart require confirmation if a high score is in progress?

---

## 7. Current implementation findings

### 7.1 Health system and dependencies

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

### 7.2 Player reset, respawn and out-of-world handling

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
- Respawn always restores thrust as well as health; whether thrust should be
  restored under the new rules is an open design question.

For the proposed system, respawn should preserve accumulated score and level
progress, apply the fall penalty once, reset rotation/contact/combo state as
decided, and use a level-defined fall boundary or fall volumes rather than
assuming one global Y threshold forever.

### 7.3 Collision detection and Ammo.js information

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
- Maximum and/or total impulse, capped for scoring.
- Pre-step relative velocity at the contact point.
- Normal closing speed.
- Contact position.
- Separation event when the pair is no longer in contact.
- Cooldown or separation requirement before the same block/face can score
  again.

Manifolds can exist with zero contact points, and contact points can appear,
disappear or move between steps. Scoring must therefore be based on derived
pair/face state, not raw point count.

### 7.4 Impact severity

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
measure, with impulse as supporting evidence or a cap/sanity check. It should
use diminishing returns and a maximum award per impact.

The player controller overwrites horizontal velocity while input is held and
raises upward velocity while thrusting. Impact calculations and recovery
detection must account for the fact that player velocity is not purely the
result of external physics forces.

### 7.5 Player rotation and completed-rotation detection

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
4. Accumulate signed rotation around relevant world or player axes.
5. Track airborne/contact state separately.
6. Award when accumulated rotation crosses a full-turn threshold.
7. Reset or carry forward the remainder according to the trick rules.

For named tricks, rotation may need to be decomposed into flip, roll and yaw
components. Because the slab rotates freely in 3D, a single world-axis
accumulator may not perfectly classify every tumbling motion. The first
implementation should favour understandable, forgiving detection over exact
gymnastics terminology.

Respawn, level reset and stable landing must reset rotation accumulation.
Contact may either end a rotation trick or convert it into a combo event;
that is a design decision.

### 7.6 Block contact and contact-face identification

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
- Separation/cooldown rules.
- A record of blocks/faces already scored in the current combo or run.

### 7.7 Stable landing detection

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

### 7.8 Checkpoint crossing, height and velocity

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
- Height relative to checkpoint top, centre or gate.
- Speed magnitude and/or velocity in the intended crossing direction.
- Once-only or cooldown state per checkpoint.

Segment-based crossing detection is preferable for high-speed fly-throughs,
because a point-in-volume test can miss a player who passes through a thin
volume between frames. The current finish volume is generous, but a future
gate may not be.

### 7.9 Existing scoring, timer, completion and HUD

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

The existing score field and HUD element can be reused, but the scoring model
needs to change from a single completion calculation to live event-based
accumulation plus level-specific finalisation.

If falls are no longer tracked, the falls HUD element and completion/timeout
messages should be removed or replaced. If health is removed, the mobile HUD
grid also needs rebalancing so thrust and score remain prominent.

### 7.10 Supporting the two level types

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
    fallPenalty: {type: 'fixed', points: 250},
    checkpoints: [
        {
            id: 'checkpoint-1',
            position: {x: -2, y: 5, z: -45},
            radius: 4,
            respawn: {x: -2, y: 5, z: -45},
            required: false,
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

- Trick mode finalises on timer expiry.
- Goal mode finalises on end-checkpoint crossing.
- Goal mode may or may not have a hard timer.

A full framework should wait for level loading/unloading and explicit game
states. However, the scoring system should be designed so that finalisation
is a separate function rather than being embedded in finish-block detection.

### 7.11 Trick notifications and rendering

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

## 8. Feasibility by scoring category

| Category | Already supported | New functionality required | Main challenge |
| --- | --- | --- | --- |
| Rotation tricks | Quaternion, free angular physics, angular velocity in Ammo | Airborne state, delta-quaternion integration, trick state | Classifying tumbling rotation without farming |
| Block contact | Ammo manifolds and contact points | Body/block identity, contact begin/end, cooldowns | Aggregating points into one event |
| Underside hit | Contact normal and local point available | Face classification | Normal orientation and edge contacts |
| Multiple blocks | Block definitions and physics bodies | Stable block IDs, scored-block set | Repeat/farming rules |
| Side landing | Player quaternion, contact normal available | Stable-contact timer, orientation/velocity thresholds | Distinguishing stable rest from momentary impact |
| Checkpoint height/speed | Player position, finish volume, velocity in Ammo | Checkpoint IDs/volumes, velocity getter, crossing segment | High-speed tunnelling and bonus caps |
| Impacts | Applied impulse already scanned | Pre-step velocity, contact identity, aggregation | Avoiding per-point/per-frame scoring |
| Recovery bonus | Respawn and movement state | Impact event followed by recovery criteria | Defining recovery fairly |
| Falling penalty | Fall detection and respawn | Score accumulation, penalty policy, combo interaction | Global fall threshold and repeated penalties |
| Combos | Timer and score fields | Scoring events, combo state, variety/multiplier rules | Banking, expiry and anti-farming |
| Notifications | DOM HUD and follow camera | Projection helper, pooled notification layer | Overlap and DOM update cost |
| Trick levels | Timer and timeout state | Mode definition and score finalisation | Level lifecycle |
| Goal levels | Finish volume and completion state | End checkpoint identity and live score | Timer rules and checkpoint order |

---

## 9. Relevant bugs and architectural limitations

These are documented for future work. They were not fixed in this task.

1. **Intermediate checkpoint is not a general fly-through trigger.** It
   requires the grounded heuristic.
2. **Only one checkpoint can activate.** `checkpointReached` is a single
   boolean.
3. **Finish detection is geometric, not contact-based.** This enables
   fly-through completion, but the volume is implicit rather than defined as
   a checkpoint gate.
4. **Health loss is per contact point and frame-scaled.** It is unsuitable as
   an impact-scoring model.
5. **Score is overwritten at finish.** Live trick points would be lost unless
   finalisation changes.
6. **Timeout does not finalise a score.** Trick levels need a different
   timeout path.
7. **Fall handling increments falls and adds time penalty.** Both conflict
   with the proposed direction if falls are not tracked and score penalty
   replaces time penalty.
8. **Global fall Y threshold.** Future levels may need fall volumes or
   level-specific boundaries.
9. **Grounded detection is a top-surface heuristic.** It cannot support side
   landings, underside contact or reliable airborne state.
10. **No block identity on Ammo bodies.** Contact scoring cannot yet tell
    which block was hit.
11. **No public player velocity getters.** Checkpoint speed, impact and
    recovery systems need linear and angular velocity access.
12. **No explicit game-state machine.** Boolean combinations will become
    harder to reason about as trick/goal modes are added.
13. **No level unload/reload lifecycle.** Multiple levels and modes need
    repeatable creation and disposal.
14. **HUD/debug DOM updates every frame.** Notification and combo displays
    should avoid adding unnecessary layout work.
15. **Unknown levels silently fall back to level 1.** Level mode data should
    be validated rather than silently substituted.

---

## 10. Suggested implementation order

### Step 1: Decide the first scoring slice

Before coding, settle only the decisions needed for a prototype:

- Fixed, proportional or hybrid fall penalty.
- Whether score can go negative.
- Whether falling breaks a combo.
- Whether combo points bank immediately.
- Whether goal levels have a hard timer.
- Initial combo window and multiplier cap for playtesting.

Exact values can remain tuning constants.

### Step 2: Add contact identity and gameplay events

- Assign stable IDs to player and block bodies.
- Track player/block contact begin and end.
- Aggregate contact points by pair and face.
- Capture pre-step linear/angular velocity.
- Emit events such as `blockContact`, `blockSeparated`, `impact`,
  `checkpointCrossed`, `fellOutOfWorld` and `landed`.
- Add debug display for recent events before awarding points.

This is the foundation for block interaction, underside hits, impacts,
landings, combos and sound.

### Step 3: Add score and combo state as testable logic

- Create a scoring module separate from rendering and Ammo.
- Accept scoring events with type, base points, block/face identity and time.
- Implement combo expiry, variety, diminishing returns and multiplier cap.
- Keep score accumulation separate from level finalisation.
- Unit-test combo sequences without needing a browser or physics world.

### Step 4: Make the player indestructible and change falling

- Remove health dependencies listed in section 7.1.
- Remove falls as a displayed statistic if that decision stands.
- Apply one score penalty per fall.
- Preserve accumulated score through respawn.
- Reset rotation/contact state on respawn.
- Decide thrust restoration and combo breaking.
- Update HUD and messages.

### Step 5: Add notifications and combo HUD

- Add world-to-screen projection.
- Add pooled floating notifications with a visible cap and merging.
- Add persistent combo/multiplier display with expiry indication.
- Keep main score visible.
- Test portrait, landscape and desktop layouts.

### Step 6: Implement rotation and airborne tricks

- Add airborne/contact state.
- Integrate delta-quaternion rotation.
- Award completed rotations once.
- Handle reversal, multiple rotations and landing/contact transitions.
- Add debug readouts for accumulated rotation.

### Step 7: Implement block, underside, impact and landing awards

- Use contact events from Step 2.
- Add face classification.
- Add distinct-block and variety tracking.
- Add impact severity from pre-step relative velocity and capped impulse.
- Add stable-landing detection, including side landings.
- Tune anti-farming cooldowns through playtesting.

### Step 8: Generalise checkpoints

- Give checkpoints IDs and explicit trigger volumes.
- Support multiple checkpoints.
- Preserve fly-through behaviour.
- Add segment crossing detection.
- Add height/speed bonuses with caps.
- Separate respawn updating from scoring if required.

### Step 9: Add level modes and finalisation

- Add validated level mode data.
- Trick mode finalises on timer expiry.
- Goal mode finalises on end-checkpoint crossing.
- Add explicit game states as needed.
- Add repeatable level load/unload before supporting multiple playable levels.

### Step 10: Tune and expand

- Playtest scoring values, combo window, multiplier cap and fall penalty.
- Check for farming loops.
- Add best score/combo persistence only after level identity is stable.
- Consider sound effects driven by the same scoring events.

---

## 11. Open design questions summary

1. Fixed, proportional or hybrid fall penalty?
2. Can score go negative?
3. Does falling break a combo?
4. Are combo points banked immediately or on combo completion?
5. Does a large impact preserve, extend or break a combo?
6. What counts as recovery after an impact?
7. Must rotation tricks land successfully to score?
8. Which rotation axes and orientations count as named tricks?
9. Does ordinary block contact score, or only special faces/interactions?
10. How are repeated block contacts prevented from farming points?
11. What duration and velocity thresholds define a stable landing?
12. Are checkpoint height/speed bonuses capped, and how?
13. Must checkpoints be visited in order?
14. Can checkpoints score more than once?
15. Do goal-based levels have a hard time limit?
16. Is there a time bonus in goal-based levels?
17. Can trick levels be ended early voluntarily?
18. Is thrust restored after falling?
19. Does the timer pause during respawn?
20. Are best scores and best combos stored per level?

---

## 12. Conclusion

The proposed direction fits the existing physics well. The slab already tips,
rolls, bounces and interacts with angled blocks, and Ammo.js exposes enough
contact information to support block identity, face detection, impact scoring
and stable-landing detection.

The main missing foundation is not point values. It is a reliable gameplay
event layer: who contacted what, on which face, at what speed, whether the
contact has just begun, whether the player is airborne, and whether a
checkpoint was crossed. Once those events exist, score, combo and
notification systems can be built and tested independently.

Health removal is feasible and its dependencies are contained, but it should
be done as part of the indestructible-player and falling-penalty change rather
than by deleting isolated lines. The current completion-only score, single
checkpoint boolean, grounded heuristic and global fall threshold are the main
existing behaviours that need deliberate replacement.
