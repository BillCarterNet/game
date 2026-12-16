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
- A large impact extends a combo rather than breaking it.

The current health system should therefore be removed in a later
implementation task, after its dependencies have been replaced or removed
cleanly. It has not been removed as part of this documentation task.

### Falling out of the world

**Agreed decisions:**

- Falling out of the playable world does not end the level or the run.
- Falling applies a **fixed score penalty**.
- The penalty amount is defined in the level data.
- The player respawns and gameplay continues.
- Falling **breaks the current combo**.
- Unbanked combo points are lost when the combo is broken.
- Points from completed, banked combos are retained, subject to the fall
  penalty itself.
- Scores are allowed to go below zero.
- Thrust is restored after falling, at least initially.
- The timer does not pause during respawning.
- Do not introduce or retain a fall counter as a separate statistic unless a
  compelling gameplay reason emerges.

A silly achievement for achieving a particularly bad negative score is a
possible future idea, not a current requirement.

Remaining **open questions**:

- What fixed penalty values are appropriate for different levels?
- Is the respawn point always the start or latest checkpoint, or could some
  levels define another recovery point?
- Should there be a brief control lockout or visual transition after respawn?
- Should thrust restoration become a debug option, a level option, or remain
  a fixed rule after playtesting?

---

## 2. Level types

Two level types are proposed. This is a design direction, not yet a full
level-type framework.

### 2.1 Trick / time-based levels

**Agreed decisions:**

- The level is time-limited, with the limit defined in level data.
- It cannot be ended early voluntarily.
- The score is finalised when the timer expires.
- Falling applies the level's fixed penalty, breaks the combo, respawns the
  player and does not end the level early.

**Proposal:**

- No required destination or finish checkpoint.
- The player performs tricks and accumulates points within the time limit.
- The player is free to experiment with the physics and environment.

Open questions:

- Are checkpoints present as scoring gates or respawn points even though
  there is no finish?
- Does reaching an optional target add time or points?
- Is there a target score or medal thresholds, in addition to per-level
  records?
- When the timer expires during an active combo, is that combo banked,
  lost, or partially banked? This needs an explicit decision; see section 4.

### 2.2 Goal-based levels

**Agreed decisions:**

- The level has a hard time limit defined in level data.
- All required checkpoints must be visited for successful completion.
- Required checkpoints do **not** need to be visited in a prescribed order.
- The final/end checkpoint completes the level only when the other required
  checkpoints have also been visited. If the player reaches the final
  checkpoint first, the exact behaviour still needs deciding; see below.
- The score counts only on successful completion.
- Completing the level awards a time bonus.
- Falling applies the level's fixed penalty, breaks the combo, respawns the
  player and does not automatically invalidate the run.
- Checkpoints, including the final checkpoint, can be reached by flying
  through them. The player must not be required to land on a checkpoint.

Additional checkpoints may be placed at opposite sides of a level to create
exploration or challenge: the player chooses the route and order, but must
visit all required checkpoints.

Open questions:

- If the hard timer expires before completion, is the run simply failed with
  no final score, or is some record still updated?
- If the player passes through the final checkpoint before visiting all
  required checkpoints, does it score but not complete, remain unvisited
  until requirements are met, or complete only on a later pass?
- Are all checkpoints required, or can a level also contain optional
  checkpoints?
- Does passing a checkpoint always update the respawn point, or are scoring
  checkpoints and respawn checkpoints separate concepts?
- Can the player choose a respawn checkpoint, or is it always the most
  recently visited one?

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

The categories in this section mix agreed decisions and proposals. None
should be implemented as isolated point increments scattered through the
physics loop. They should emit scoring events into a common scoring/combo
system, described in sections 4 and 7.

### 3.1 Tricks and rotations

**Agreed decisions:**

- Count completed rotations regardless of axis or orientation.
- Do not create elaborate named gymnastics tricks for the square player.
- The system should be understandable to the player.
- Avoid double-counting and avoid overloading the detection system.
- Fast spinning should make the rotation count increase quickly and visibly.
- Rotation tricks normally require a successful landing before they score.
- A possible exception is passing through the final/end checkpoint: a
  rotation completed as part of that successful finish may still count.

Possible awards:

- Completed 360-degree rotation, banked into the combo only after the
  required successful landing or qualifying finish.
- Additional reward for multiple rotations in one airborne period.
- Combinations of rotations with block contact, checkpoint crossings,
  impacts or unusual landings.

Design requirements:

- Do not award points repeatedly for partial rotations.
- Do not award points per physics frame.
- Reversing a rotation should reduce or cancel accumulated rotation rather
  than allowing the player to farm by rocking back and forth.
- The same completed rotation should be counted once.
- Multiple rotations should be recognised as a sequence, not as unrelated
  frame-by-frame events.
- The visible rotation count can update during the airborne period even
  though the points are not yet added to the combo. The display should make
  clear that the rotation is pending a successful landing.

#### Landing requirement without overcomplicating scoring

**Proposal:** keep a small pending-trick state for the current airborne
period:

1. Completed rotations increment a pending rotation count.
2. A successful stable landing converts pending rotations into one scoring
   event, or one event per rotation if combo variety requires it.
3. Falling out of the world discards pending rotations and breaks the combo.
4. Passing through the final checkpoint in a way that successfully completes
   the level can convert pending rotations before finalisation.
5. Ordinary block contact, impact or checkpoint crossing can extend the
   combo without necessarily banking the pending rotation points.

This keeps rotation detection separate from combo banking. The rotation
system reports completed rotations and landing/finish outcomes; the scoring
system decides their point value.

Open questions:

- Does a 180-degree flip that lands upside down count as a rotation trick, a
  landing, or both? It is not a completed 360-degree rotation under the
  current decision.
- What exactly counts as a successful landing for pending rotations: stable
  landing as defined in section 3.3, any sustained contact, or remaining in
  the world after contact?
- If the player completes rotations, hits a block, bounces and rotates again
  before landing, is that one pending sequence or several?
- Does passing an ordinary checkpoint bank pending rotations, or only the
  final checkpoint on successful completion?
- If the timer expires while rotations are pending in a trick level, are
  they lost?

### 3.2 Block interaction and six-face exploration

**Agreed direction:** reward exploration of all six faces of each block.

Proposed scoring hierarchy:

- Top face: small reward.
- Each side face: slightly larger reward.
- Bottom face: largest reward.
- Touching all six faces of the same block: additional completion bonus.

**Agreed decision:** each individual face of a given block scores only once
during a level. This prevents farming by repeatedly touching the same face.

The six faces are distinct: top, bottom, and the four sides. Touching one
side does not count as touching the opposite side.

Design requirements:

- A distinct face contact is not the same as every Ammo contact point.
- Resting or sliding contact should not repeatedly award points.
- A face already scored in the level does not score again, even in a later
  combo.
- Contact with different blocks and faces can still contribute to combo
  variety when those faces have not already scored.
- The all-six-faces bonus is awarded once per block per level, when the
  sixth distinct face is first scored.

#### Avoiding double-counting

**Proposal:** maintain a six-bit mask per block for the current level:

```text
bit 0: top
bit 1: bottom
bit 2: local +X side
bit 3: local -X side
bit 4: local +Z side
bit 5: local -Z side
```

When a clear face contact is detected:

1. If that face bit is already set, award no face points.
2. If it is not set, set it and emit one face-scoring event.
3. If the mask becomes all six bits and the completion bonus has not yet
   been awarded for that block, emit one additional completion event.

The mask and completion flag reset when a new level attempt starts. They do
not reset on respawn, combo expiry or combo break; otherwise the player
could farm the same faces repeatedly within one level.

Open questions:

- Do start, checkpoint and finish blocks participate in six-face scoring, or
  are some blocks excluded?
- Does face contact need a minimum impact speed or contact duration?
- If a face is touched during a combo that is later broken by falling, the
  face points are unbanked and lost, but the face has still been used for
  the level. Is that intended, or should face availability be restored?
  The current once-per-level decision suggests it remains used, but this
  interaction with combo banking needs explicit confirmation.
- Does the all-six-faces bonus enter the current combo, or is it banked
  immediately as an exploration bonus?
- Are face values defined globally, per block type, or per level?

### 3.3 Stable landings

Possible awards:

- Stable landing on the side of a block.
- Stable upside-down landing.
- Landing on a narrow or angled surface.
- Landing after a rotation, large drop, bounce or checkpoint crossing.
- Successful landing that banks pending rotation tricks.

A landing should be stable, not merely a momentary collision.

**Agreed direction:** duration and velocity thresholds need tuning and are
good candidates for adjustable debug values. Final values are not invented
here.

Parameters that may be useful to expose in debug controls:

- Minimum stable-contact duration.
- Maximum linear velocity for a stable landing.
- Maximum angular velocity for a stable landing.
- Maximum vertical velocity, if separate from total linear velocity.
- Orientation tolerance for top, side and upside-down landings.
- Contact-normal alignment tolerance.
- Time allowed for brief contact loss without resetting the stability timer.
- Whether player input must be released, if that becomes a rule.

Open questions:

- Does the player need to remain stable until input is released?
- Can a side landing score if the slab then tips onto its top or bottom?
- Does sliding while stable count?
- Are landings on slippery or bouncy blocks worth more?
- Is the stable-landing award separate from face-contact points, or does
  landing on a new face produce both?

### 3.4 Checkpoints

**Agreed decisions:**

- Preserve fly-through checkpoint behaviour.
- Checkpoints do not need to be visited in a prescribed order.
- All required checkpoints must be visited for successful goal-level
  completion.
- Each checkpoint scores only once per level.
- Height and velocity bonuses are uncapped in principle.
- Goal-based levels award a time bonus.
- Time, height and velocity bonuses contribute to the overall
  checkpoint/level score.
- Additional checkpoints must be clearly visible.
- The final checkpoint must be visually distinguishable from ordinary
  checkpoints.

#### Possible checkpoint scoring approach

**Proposal:** when a checkpoint is first visited, calculate separate
components and show them in the notification or completion breakdown:

```text
checkpoint points =
    base checkpoint value
  + height bonus
  + velocity bonus
```

For the final checkpoint on successful goal-level completion:

```text
final checkpoint points =
    base final-checkpoint value
  + height bonus
  + velocity bonus
  + time bonus
```

The exact formulae are not settled. Height might be measured relative to the
checkpoint centre or gate, and velocity might be total speed or speed in a
defined crossing direction. Those choices affect exploits and must be made
explicitly before implementation.

It also needs deciding whether checkpoint points:

- Enter the current combo as unbanked points;
- Are banked immediately because the checkpoint can score only once; or
- Use a hybrid, such as base points banked immediately and height/velocity
  bonuses entering the combo.

The same question applies to the final time bonus, although successful
completion is a natural point at which to bank everything that is allowed to
count.

#### Risks of uncapped height and velocity bonuses

Uncapped bonuses are an agreed principle, but they create predictable risks:

- **Height farming before first visit:** because each checkpoint scores once,
  the player may delay visiting it while climbing as high as possible. That
  may be intended risk-taking, but thrust regeneration and respawn thrust
  restoration could make extreme height a dominant strategy.
- **Velocity farming:** falling from a great height can create very high
  speed before crossing. If total speed is rewarded, a near-vertical fall
  through a checkpoint may beat a skilful horizontal approach.
- **Direction ambiguity:** rewarding total speed encourages crossing in any
  direction, including backwards or downwards. Rewarding directional speed
  requires a defined intended direction for each checkpoint.
- **Physics exploits:** bounce, thrust, angled blocks, respawn position or
  collision impulses may create speeds beyond normal movement. Uncapped
  formulae turn small physics exploits into large score differences.
- **Numerical and display scale:** extremely large bonuses can dwarf trick,
  face and combo scoring and make records depend on one checkpoint approach.
- **Tunnelling:** high velocity increases the chance of passing through a
  thin trigger volume between frames. Segment-based crossing detection is
  essential.
- **Measurement timing:** height and velocity must be sampled at the
  crossing point, interpolated between frames if necessary, not simply at
  the next rendered frame after the player has travelled beyond the gate.
- **Combo interaction:** if uncapped checkpoint bonuses enter a combo and
  are then multiplied, the result can grow much faster than the underlying
  height or velocity. Whether checkpoint bonuses are multiplied needs a
  decision.

Possible mitigations that do not impose a hard cap include linear rather
than exponential formulae, diminishing returns, directional velocity,
height measured only above a defined gate, and excluding checkpoint bonuses
from combo multipliers. None of these is decided yet.

#### Checkpoint visibility and presentation

**Proposal:**

- Ordinary checkpoints use a clear gate, ring, beacon or banner geometry
  that shows where to pass through.
- After being visited, an ordinary checkpoint disappears, becomes
  translucent, changes colour, or otherwise visibly changes state.
- The final checkpoint uses a black-and-white chequered finish banner or
  equivalent finish-line presentation.
- If required checkpoints remain unvisited, the final checkpoint should
  communicate that it is not yet active for completion, without becoming
  invisible. For example, the chequered banner could be dimmed or show a
  remaining-checkpoint count nearby.
- Checkpoint state should be readable from a distance and in both portrait
  and landscape mobile layouts.

Open questions:

- Are checkpoints gates with a defined plane/direction, volumes that can be
  entered from any direction, or beacons above blocks?
- Does a visited checkpoint disappear completely or remain as a faint marker
  for navigation/respawn?
- Does the final checkpoint score height/velocity if visited before all
  required checkpoints, or only when it completes the level?
- Does an ordinary checkpoint update respawn even if crossed at high speed
  or from an unusual direction?

### 3.5 Impacts

**Agreed direction:** replace health damage with impact scoring. The player
is indestructible. A large impact extends a combo rather than breaking it.

Possible awards:

- Hard landing.
- High-speed collision with a block.
- Particularly impressive impact.
- Recovery and continuation after a large impact.
- Impact followed by a rotation, bounce, checkpoint or stable landing as
  part of a combo.

Impact scoring must be event-based. It must not reward every contact point
or every frame of sustained contact. It also needs protection against
farming by repeatedly dropping a short distance onto the same block.

Unlike checkpoint height/velocity bonuses, no decision has been made that
impact points are uncapped. Impact caps or diminishing returns remain open.

Open questions:

- Is impact severity based mainly on normal closing speed, applied impulse,
  or a combination?
- Does a glancing impact score differently from a head-on impact?
- What counts as recovery: remaining in the world, regaining control,
  landing stably, or performing another scoring action within a window?
- Should very large impacts have diminishing returns beyond a cap?
- Does every qualifying impact extend the combo timer, or only impacts above
  a severity threshold?

### 3.6 Falling penalties

**Agreed decisions:**

- Fixed penalty defined in level data.
- Score may go below zero.
- Falling breaks the combo and loses unbanked combo points.
- Banked points from completed combos are retained apart from the penalty.
- Player respawns, thrust is restored initially, timer keeps running, and
  gameplay continues.

The penalty amount itself is level data and a tuning decision. A possible
future silly achievement for a particularly bad negative score is noted but
not designed here.

---

## 4. Combos and chaining tricks

### Agreed direction

The game should recognise a sequence of scoring events rather than treating
every trick as unrelated.

Example sequence:

1. Complete a 360-degree rotation.
2. Hit the underside of a block.
3. Bounce off another block.
4. Fly through a checkpoint.
5. Land successfully, banking pending rotation points into the combo.

The sequence could award individual trick points plus combo or multiplier
bonuses.

### Banked score versus unbanked combo points

**Agreed decisions:**

- Combo points are banked when the combo completes, not immediately.
- Falling breaks the combo.
- Unbanked combo points are lost when the combo is broken.
- Points from completed combos are retained.
- A large impact extends a combo rather than breaking it.

The scoring model therefore needs at least two distinct values:

- **Banked score:** points already secured for the current level attempt.
  Fall penalties subtract from this value, and it may go below zero.
- **Unbanked combo points:** potential points accumulated by the current
  combo. They are displayed as at risk and are added to banked score only
  when the combo completes successfully.

The HUD and notifications should not present unbanked points as if they were
already secured. A display such as `Banked 1,250  Combo +640 x3` would make
the distinction clear, although the exact layout is not decided.

### How a combo completes or breaks

**Proposal:** the normal successful completion is combo timer expiry. When
the timer expires without the player falling out of the world, the unbanked
combo points are added to banked score and the combo state resets.

Falling is an explicit break: unbanked points are discarded, the fixed fall
penalty is subtracted from banked score, and the player respawns.

Other endings need explicit decisions:

- Trick-level timer expiry during an active combo.
- Goal-level hard timer expiry during an active combo.
- Successful final-checkpoint completion during an active combo.
- Manual restart during an active combo.
- Stable landing: does it complete a combo immediately, or merely add points
  and let the timer expire?

Successful goal completion is a natural banking point, especially because a
rotation completed as part of the finish may count. Trick-level timer expiry
is less obvious: banking the active combo rewards play up to the final
second, while losing it creates a harsh end-of-level cliff. This remains an
open question.

### Combo window

**Proposal:**

- A scoring event starts or extends a short combo timer.
- Another scoring event before expiry extends the combo.
- If no scoring event occurs before expiry, the combo completes and banks.
- The HUD communicates multiplier and time remaining.
- A large impact extends the timer.

Exact window length is not settled. It may need to differ by event type; for
example, a long airborne rotation should not necessarily cause a combo to
expire before the player has a chance to land. Pending rotations may need to
pause, extend or otherwise interact with the combo timer.

### Variety bonus

**Proposal:**

- Different trick types in one combo are worth more than repeating the same
  trick.
- Repeated identical events have diminishing returns where repetition is
  still allowed.
- Contacting different blocks or faces counts towards variety.
- The system should encourage experimentation rather than finding one
  repeatable farming loop.

Face and checkpoint scoring already have once-per-level limits. Variety
tracking should not accidentally make those one-time events repeatable.

### Multipliers

**Proposal:**

- Sustaining a combo increases a multiplier.
- The multiplier is capped to prevent runaway scoring.
- The cap and growth rate are tuning values.

Open questions:

- Does the multiplier apply to each event as it is added to unbanked points,
  or is it applied to the whole combo when it banks?
- Does the multiplier increase by event count, variety, elapsed combo time,
  or total base points?
- Are checkpoint height/velocity/time bonuses multiplied?
- Are face-completion bonuses multiplied?
- Does the displayed unbanked value include the current multiplier, or show
  base points and multiplier separately?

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

Notifications and HUD must distinguish banked score from unbanked combo
points. A trick notification during a combo should not imply that its points
are already safe if falling would lose them.

### Floating notifications

**Proposal:**

- Appear close to the player in screen space.
- Drift gently downwards or move subtly.
- Fade away after a short period.
- Show trick name and points awarded.
- Stack or offset multiple notifications so they remain readable.
- Do not obscure the player, landing area or touch controls.
- Show pending rotation count visibly during fast spinning, while making
  clear that landing is still required.

### Combo display

**Proposal:**

- Show current combo count, unbanked points and multiplier.
- Show expiry through a shrinking bar, fading, pulsing, or another clear
  indicator.
- Make combo banking and combo breaking visually distinct.
- Optionally show best combo in the current run or level.

### Main score

**Proposal:**

- Banked score remains visible independently of notifications.
- Negative banked score is displayed normally, not clamped to zero.
- Score changes should be readable without relying only on floating text.
- Best combo or another record may be shown if it does not clutter the HUD.

### Frequent events

The presentation layer needs limits:

- Maximum number of simultaneously visible notifications.
- Merge repeated identical events where appropriate.
- Replace or summarise low-value events when higher-value events occur.
- Avoid spawning a DOM element for every physics contact.
- Keep notifications away from the mobile joystick and thrust button.

No HUD redesign is part of this documentation task.

---

## 6. Score, timing, completion, records and debug tools

### 6.1 Score and level completion rules

| Situation | Trick level | Goal-based level |
| --- | --- | --- |
| Timer expires | Finalise result; active-combo treatment open | Hard limit reached; successful completion no longer possible |
| All required checkpoints visited, then final checkpoint | Not applicable | Complete level, award time bonus and finalise score |
| Final checkpoint before requirements met | Not applicable | Behaviour open: score only, inactive, or later pass required |
| Ordinary checkpoint | Optional scoring/respawn gate if present | Score once; order does not matter |
| Fall out of world | Fixed penalty, combo breaks, respawn, continue | Fixed penalty, combo breaks, respawn, continue |
| Large impact | Possible points, extends combo, no damage | Possible points, extends combo, no damage |
| Manual restart | Reset attempt; cannot end trick level early voluntarily | Reset attempt |

**Agreed decisions:**

- Falling does not end the level.
- Respawning does not erase banked score.
- Unbanked combo points are lost on falling.
- Collisions and impacts do not cause health loss or destruction.
- Goal-based score counts only on successful completion.
- Trick-level score finalises when the timer expires.
- Goal-based levels have a hard time limit and a completion time bonus.
- Trick levels cannot be ended early voluntarily.
- Thrust is restored after falling initially.
- Timer does not pause during respawning.
- Score may go below zero.

Remaining ambiguities are listed in section 11.

### 6.2 Best scores and records

**Agreed direction:** retain records per level, not only globally.

For goal-based levels, proposed records include:

- Fastest completion time.
- Best combo by points.
- Highest combo by number of scoring actions.
- Highest final score should also be considered, even though it was not
  explicitly listed, because final score is the main result of the mode.

For trick levels, equivalent records should reflect the fixed time limit:

- Highest final score.
- Best combo by points.
- Highest combo by number of scoring actions.
- Fastest completion time does not apply because the level cannot be ended
  early and always runs to timer expiry.

#### Proposed record structure

**Proposal:** store records by stable level ID and mode/version, for
example:

```js
{
    levelId: 'first-steps',
    levelVersion: 1,
    mode: 'goal',
    bestFinalScore: 12500,
    fastestCompletionSeconds: 48.2,
    bestComboPoints: 3200,
    highestComboActions: 14,
    updatedAt: '2026-12-16T14:13:00Z'
}
```

For a trick level, `fastestCompletionSeconds` would be absent or null.

Ambiguities to resolve:

- Does best combo mean highest unbanked value reached, highest banked combo,
  or highest combo in a successfully completed/finalised run?
- If a combo is broken by falling, can it still set a best-combo record?
- Does highest combo count scoring events, distinct trick types, rotations,
  or all actions including impacts and face contacts?
- Are records updated during a run, only on finalisation, or only on
  successful goal completion?
- If a goal run times out, can its best combo still be recorded?
- Are negative-score records or a worst-score achievement stored?
- What happens to records when a level is edited? A level version or content
  hash may be needed so old records do not silently apply to a changed
  level.
- Are records local to the browser/device initially, or synchronised later?
  No backend is assumed in this document.

### 6.3 Debug controls and telemetry

**Agreed direction:** the debug interface remains desktop-only. It may be
split into two areas, and parts that no longer serve a useful purpose may be
removed.

#### A. Debug controls / value editing

**Proposal:** a controls area for adjustable physics and gameplay values,
such as:

- Existing thrust upward velocity, usage, regeneration and cut-off.
- Stable-landing duration and velocity/angular-velocity thresholds.
- Whether thrust is restored after respawning.
- Combo window, multiplier and scoring values during tuning.
- Fall penalty override for testing, without changing level data.
- Checkpoint bonus formula parameters during tuning.

#### B. Debug information / telemetry

**Proposal:** a separate telemetry area for current values, such as:

- Player position, linear velocity and angular velocity.
- Current contact block, face, normal, impulse and closing speed.
- Airborne state, pending rotation count and accumulated rotation.
- Banked score, unbanked combo points, multiplier and combo time remaining.
- Checkpoint visited state and remaining required checkpoints.
- Face masks or all-six-faces progress for the current block.
- Recent scoring events and why they were awarded or rejected.

These could occupy different areas of the screen. Exact layout is not
decided.

### 6.4 Pause and frame stepping

**Proposal:** investigate desktop debug controls for:

- Pause/resume.
- Single-frame stepping.
- Advancing ten frames at a time.

Possible shortcuts suggested by Bill:

- `G`: pause/resume.
- `H`: advance one frame.
- `J`: advance ten frames.

Current key use includes WASD/arrows, Space, Enter, R, F and T, so G/H/J do
not obviously conflict with existing game controls. They still need checking
against debug input focus and browser behaviour.

Technical considerations:

- The current loop uses `requestAnimationFrame`, a clamped real-time delta,
  timer accumulation, physics stepping, collision scanning, camera smoothing
  and HUD/debug DOM writes in one function.
- `gameState.pausePhysics` exists but is never set. Pausing physics alone
  would not pause the level timer, combo timer, notifications or camera.
- A proper debug pause needs an explicit paused state and a fixed simulation
  step for H/J so one frame means a deterministic amount of game time.
- Frame stepping should advance physics, gameplay timers, scoring/combo
  state and telemetry together, then render one frame.
- Ten-frame advance should run ten fixed simulation steps, not one step with
  ten times the delta, if the aim is to inspect contact and scoring events.
- Input during pause needs rules: held movement/thrust, restart, debug
  sliders and resume should not cause a large delta jump.
- The clock must be reset or ignored on resume so paused wall-clock time does
  not become game time.
- Pause/frame-step is a debug feature and should remain desktop-only unless
  a separate player pause feature is designed.

No debug refactor, pause or frame stepping is implemented in this task.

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
- Respawn always restores thrust as well as health. Thrust restoration is
  also the agreed initial rule under the new design; health restoration
  disappears with health removal.

For the agreed system, respawn must preserve banked score and level
progress, discard unbanked combo points, apply the level's fixed fall penalty
once, restore thrust, keep the timer running, and reset pending rotation and
contact state. A level-defined fall boundary or fall volumes should replace
the assumption of one global Y threshold for future levels.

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
measure, with impulse as supporting evidence or a sanity check. Whether
impact awards are capped or use diminishing returns remains open; this is
separate from the agreed uncapped checkpoint height/velocity bonuses.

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
4. Accumulate signed rotation regardless of axis, while retaining enough
   axis information to detect reversal and avoid double-counting.
5. Track airborne/contact state separately.
6. Increment a visible pending rotation count when accumulated rotation
   crosses each full-turn threshold.
7. Convert pending rotations into combo points only on successful landing,
   or on a qualifying successful final-checkpoint finish.
8. Discard pending rotations on falling out of the world.

Because completed rotations count regardless of axis, elaborate flip/roll/yaw
classification is not required. The technical challenge is defining a total
rotation measure for free 3D tumbling that is understandable, increases
quickly during fast spinning, decreases or cancels on reversal, and does not
double-count orientation changes caused by contact jitter. A delta-quaternion
angle accumulator is the starting point, but it needs playtesting against
tumbling around changing axes.

Respawn and level reset must clear pending rotation. Stable landing banks
pending rotations into the combo. Ordinary contact or impact may extend the
combo without necessarily banking pending rotations; the exact transition
rules remain open.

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

The thresholds should be exposed as desktop debug controls during tuning:
minimum stable-contact duration, maximum linear velocity, maximum angular
velocity, orientation tolerance, contact-normal tolerance and brief
contact-loss allowance. No final values are decided here.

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
- Once-only visited/scored state per checkpoint.

Segment-based crossing detection is preferable for high-speed fly-throughs,
because a point-in-volume test can miss a player who passes through a thin
volume between frames. The current finish volume is generous, but a future
gate may not be.

The agreed design adds further requirements: multiple required checkpoints
in any order, once-only scoring per checkpoint, uncapped height/velocity
bonuses, a goal-level time bonus, visible visited-state changes, and a
visually distinct chequered final checkpoint. Height and velocity should be
sampled at the interpolated crossing point. Uncapped bonuses make tunnelling,
measurement timing and physics exploits more consequential, as discussed in
section 3.4.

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

The existing score field and HUD element can be reused as banked score, but
the model needs a separate unbanked combo value, live event-based
accumulation, negative-score display, and level-specific finalisation. The
current `Math.max(0, ...)` completion calculation conflicts with the agreed
decision that scores may go below zero.

Falls are not to be tracked as a separate statistic, so the falls HUD element
and completion/timeout messages should be removed or replaced. If health is
removed, the mobile HUD grid also needs rebalancing so thrust, banked score
and unbanked combo points remain prominent.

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
    fallPenaltyPoints: 250,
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
| Rotation tricks | Quaternion, free angular physics, angular velocity in Ammo | Airborne state, delta-quaternion integration, pending rotation count, landing conversion | Counting free 3D tumbling regardless of axis without reversal farming or double-counting |
| Six-face exploration | Ammo manifolds, normals and local contact points | Block IDs, face classifier, six-bit mask per block, completion flag | Edge/corner ambiguity and false once-per-level face consumption |
| Side landing | Player quaternion, contact normal available | Stable-contact timer, debug-tunable orientation/velocity thresholds | Distinguishing stable rest from momentary impact |
| Checkpoint height/velocity | Player position, finish volume, velocity in Ammo | Checkpoint IDs/volumes, velocity getter, crossing segment, visited state | Uncapped-bonus exploits, tunnelling and crossing-point measurement |
| Impacts | Applied impulse already scanned | Pre-step velocity, contact identity, aggregation, combo extension | Avoiding per-point/per-frame scoring |
| Recovery bonus | Respawn and movement state | Impact event followed by recovery criteria | Defining recovery fairly |
| Falling penalty | Fall detection and respawn | Banked/unbanked score, fixed level penalty, combo break | Global fall threshold and repeated penalties |
| Combos | Timer and score fields | Scoring events, combo state, banking/breaking, variety/multiplier rules | Timer expiry, finalisation and anti-farming |
| Notifications | DOM HUD and follow camera | Projection helper, pooled notification layer, banked/unbanked display | Overlap and DOM update cost |
| Trick levels | Timer and timeout state | Mode definition and score finalisation | Active combo at timer expiry; level lifecycle |
| Goal levels | Finish volume and completion state | Required checkpoints in any order, final checkpoint state, time bonus | Final checkpoint visited early; hard-timer failure |
| Records | Level number/name only | Stable level ID/version, per-level record storage | Defining best combo and handling edited levels |
| Debug split | One desktop debug HUD with thrust sliders and telemetry | Separate controls/telemetry areas, remove obsolete items | Layout and input focus |
| Pause/frame step | `pausePhysics` flag exists but is unused | Explicit paused state, fixed-step simulation, clock handling | Advancing all gameplay timers/events consistently |

---

## 9. Relevant bugs, contradictions and architectural limitations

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
   timeout path, including a decision for active combos.
7. **Fall handling increments falls and adds a time penalty.** This conflicts
   with fixed score penalty, combo breaking, no fall statistic, thrust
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
implementation list; they are recorded as open questions in section 11. The
most important are active-combo treatment at timer expiry/final completion,
whether once-per-level face/checkpoint points can be lost through combo
breaking, and whether uncapped checkpoint bonuses are multiplied by combos.

---

## 10. Suggested implementation order

### Step 1: Settle the remaining prototype rules

The major decisions are now recorded. Before coding the first scoring slice,
settle:

- Active combo treatment on trick timer expiry and goal completion.
- Whether checkpoint and face-completion points enter the combo or bank
  immediately.
- Whether once-per-level face/checkpoint availability is consumed if its
  unbanked points are later lost by falling.
- Final checkpoint behaviour when visited before requirements are met.
- Initial combo window, multiplier cap and stable-landing debug parameters
  for playtesting.

Exact point values can remain tuning constants.

### Step 2: Add contact identity and gameplay events

- Assign stable IDs to player and block bodies.
- Track player/block contact begin and end.
- Aggregate contact points by pair and classify face with confidence.
- Capture pre-step linear/angular velocity.
- Emit events such as `blockFaceContact`, `blockSeparated`, `impact`,
  `checkpointCrossed`, `fellOutOfWorld` and `landed`.
- Add telemetry for recent events before awarding points.

This is the foundation for six-face exploration, impacts, landings, combos
and sound.

### Step 3: Add banked/unbanked score and combo state as testable logic

- Create a scoring module separate from rendering and Ammo.
- Accept scoring events with type, base points, block/face/checkpoint
  identity and time.
- Implement combo expiry banking, falling break, variety, diminishing
  returns and multiplier cap.
- Keep banked score, unbanked combo points and level finalisation distinct.
- Unit-test combo sequences without needing a browser or physics world.

### Step 4: Make the player indestructible and change falling

- Remove health dependencies listed in section 7.1.
- Remove falls as a displayed statistic.
- Apply the level's fixed fall penalty once.
- Break the combo and discard unbanked points.
- Preserve banked score and level progress through respawn.
- Restore thrust, keep timer running, reset pending rotation/contact state.
- Update HUD and messages, including negative banked score.

### Step 5: Add notifications and combo HUD

- Add world-to-screen projection.
- Add pooled floating notifications with a visible cap and merging.
- Show pending rotation count during spinning.
- Add persistent banked score, unbanked combo points, multiplier and expiry
  indication.
- Make banking and breaking visually distinct.
- Test portrait, landscape and desktop layouts.

### Step 6: Implement rotation and airborne tricks

- Add airborne/contact state.
- Integrate delta-quaternion rotation regardless of axis.
- Increment visible pending rotation count for each completed rotation.
- Convert pending rotations to combo points on successful landing or
  qualifying final-checkpoint completion.
- Handle reversal, multiple rotations, contact transitions and falling.

### Step 7: Implement face, impact and stable-landing awards

- Use contact events from Step 2.
- Add six-bit face masks and all-six-faces completion bonus.
- Apply top/side/bottom hierarchy with once-per-level face scoring.
- Add impact severity from pre-step relative velocity and impulse evidence.
- Ensure large impacts extend the combo.
- Add stable-landing detection with debug-tunable thresholds.

### Step 8: Generalise checkpoints

- Give checkpoints IDs, explicit trigger volumes and required/optional
  status.
- Support multiple required checkpoints in any order.
- Preserve fly-through behaviour and once-only scoring.
- Add segment crossing detection and crossing-point height/velocity sampling.
- Add uncapped height/velocity bonuses and goal time bonus according to the
  formulae chosen after exploit review.
- Add visited-state visuals and chequered final checkpoint presentation.
- Separate respawn updating from scoring if required.

### Step 9: Add level modes, finalisation and records

- Add validated level mode, time limit and fall-penalty data.
- Trick mode finalises on timer expiry and cannot end early voluntarily.
- Goal mode has a hard timer and finalises only on successful completion.
- Add stable level IDs/versions and per-level records.
- Add explicit game states as needed.
- Add repeatable level load/unload before supporting multiple playable levels.

### Step 10: Improve debug workflow

- Split desktop debug controls from telemetry.
- Remove obsolete debug items.
- Expose stable-landing, combo, scoring and respawn tuning values.
- Investigate G pause/resume, H single-frame step and J ten-frame advance
  with fixed simulation steps.

This step can be interleaved earlier if tuning is blocked by the current
debug interface, but it is not a prerequisite for the scoring model itself.

### Step 11: Tune and expand

- Playtest scoring values, combo window, multiplier cap, fall penalties and
  stable-landing thresholds.
- Check for farming loops and uncapped checkpoint-bonus exploits.
- Consider the negative-score achievement.
- Consider sound effects driven by the same scoring events.

---

## 11. Remaining design questions for Bill

1. When a trick-level timer expires during an active combo, are unbanked
   combo points banked, lost, or partially banked?
2. When a goal level is successfully completed during an active combo, is
   the combo banked before final score calculation?
3. Do ordinary checkpoint points enter the unbanked combo, bank immediately,
   or use a hybrid?
4. Are checkpoint height/velocity bonuses and the goal time bonus affected
   by combo multipliers?
5. If face or checkpoint points are unbanked and then lost by falling, is
   that face/checkpoint still consumed for the rest of the level?
6. Does the all-six-faces bonus enter the combo or bank immediately?
7. Which blocks participate in six-face scoring: all blocks, or excluding
   start/checkpoint/final blocks?
8. Does face contact need a minimum impact speed or contact duration?
9. What exactly counts as a successful landing for pending rotations?
10. Does ordinary checkpoint crossing bank pending rotations, or only stable
    landing and successful final completion?
11. If the final checkpoint is visited before all required checkpoints, does
    it score, remain inactive, or require another pass later?
12. Are optional checkpoints allowed, or is every checkpoint required?
13. Does every checkpoint update respawn, and can the player choose which
    visited checkpoint to respawn at?
14. How are checkpoint height and velocity measured: relative to what, total
    speed or directional speed, and what formulae prevent dominant exploits
    while remaining uncapped in principle?
15. What are the initial combo window, multiplier growth and multiplier cap?
16. Does stable landing complete a combo immediately, or only add points and
    let the timer expire?
17. What counts as recovery after a large impact, and which impacts qualify
    to extend the combo?
18. Are impact awards capped or diminishing, unlike checkpoint bonuses?
19. What fixed fall-penalty values should levels use?
20. Should respawn have a control lockout or visual transition?
21. For records, does best combo mean highest unbanked value, highest banked
    combo, or highest combo in a finalised/successful run?
22. Can a broken combo or timed-out goal run update combo records?
23. Does highest combo count scoring events, distinct trick types, rotations,
    or all actions including impacts and face contacts?
24. Should goal levels record highest final score as well as fastest time and
    combo records?
25. Are records local to the browser/device initially, and how are they
    versioned when levels change?
26. Which existing debug items should be removed when controls and telemetry
    are split?
27. Are G/H/J acceptable for pause, one-frame step and ten-frame advance?

---

## 12. Conclusion

The agreed direction now has a clear scoring shape: banked score is secured,
combo points are at risk until the combo completes, falling subtracts a
fixed level-defined penalty and breaks the combo, rotations count regardless
of axis but normally need a successful landing, each block face scores once
per level, checkpoints score once in any order with uncapped height/velocity
bonuses, and goal levels add a hard timer and time bonus.

The existing physics can support this direction. Ammo.js exposes enough
contact information for block identity, face detection, impact scoring and
stable-landing detection, although edge/corner face classification needs
confidence and hysteresis because face points are once per level.

The main missing foundation is a reliable gameplay event layer: who contacted
what, on which face, at what speed, whether contact has just begun, whether
the player is airborne, how many rotations are pending, and whether a
checkpoint was crossed. Once those events exist, banked/unbanked scoring,
combos, notifications, records and debug telemetry can be built and tested
independently.

Health removal remains feasible and contained. The current completion-only
score, single checkpoint boolean, grounded heuristic, global fall threshold
and combined debug HUD are the main existing behaviours that need deliberate
replacement.
