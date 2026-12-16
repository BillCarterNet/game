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

Exact point values and formulae remain tuning decisions unless explicitly
recorded below. The examples are illustrative.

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
- Falling penalty is `max(1000, 10% of current score)` for now: calculate
  10% of current score; if that is less than 1000, subtract 1000, otherwise
  subtract the 10% amount. This can drive score negative.
- Percentage and fixed minimum are debug-menu tuning values; percentage is
  also level data.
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

- Whether “current score” for the fall formula means banked score only.
  Unbanked combo points are already lost separately, so banked score is the
  practical interpretation for implementation.
- Respawn lockout duration and exact presentation; current proposal is
  central `Respawn` text while control is locked out, disappearing when
  control returns.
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
- Falling applies the level's percentage/fixed-minimum score penalty, breaks the combo, respawns the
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
- If the timer expires during an active combo, unbanked combo points are
  lost. The player is expected to watch the timer and finish the combo.

### 2.2 Goal-based levels

**Agreed decisions:**

- The level has a hard time limit defined in level data.
- All required checkpoints must be visited for successful completion.
- Required checkpoints do **not** need to be visited in a prescribed order.
- The final/end checkpoint completes the level only when the other required
  checkpoints have also been visited. Reaching it before then terminates
  the player's go and the score does not count.
- The score counts only on successful completion.
- Completing the level awards a time bonus.
- Falling applies the level's percentage/fixed-minimum score penalty, breaks the combo, respawns the
  player and does not automatically invalidate the run.
- Checkpoints, including the final checkpoint, can be reached by flying
  through them. The player must not be required to land on a checkpoint.

Additional checkpoints may be placed at opposite sides of a level to create
exploration or challenge: the player chooses the route and order, but must
visit all required checkpoints.

Further agreed decisions:

- All checkpoints are required; there are no optional checkpoints in the
  current design.
- Every ordinary checkpoint updates respawn to the most recently passed
  checkpoint. The player does not choose the respawn checkpoint.
- If the hard timer expires before completion, the run is not successful and
  does not update combo records.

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
- For now, a successful landing for pending rotations means another contact
  with a top surface. Top-contact duration defaults to **instant** and should
  remain a debug parameter. This is deliberately simpler than the
  stable-landing definition in section 3.3.
- Passing through an ordinary checkpoint adds pending rotations to the
  current combo; they bank only when that combo completes.
- Passing through the final/end checkpoint as part of a successful finish
  can also count pending rotations, and the combo is banked before final
  score calculation.

Possible awards:

- Completed 360-degree rotation, banked into the combo only after the
  required successful landing or qualifying finish.
- Additional reward for multiple rotations in one airborne period. Each
  additional spin adds an increasing amount to the pending rotation score.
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
2. Contact with a top surface converts pending rotations into combo points.
   If that contact also qualifies as a stable landing, the combo completes
   and banks immediately under the current tentative rule in section 4.
3. Falling out of the world discards pending rotations and breaks the combo.
4. Passing through an ordinary checkpoint adds pending rotations to the
   current combo; they remain unbanked until combo completion.
5. Passing through the final checkpoint in a way that successfully completes
   the level converts pending rotations and banks the combo before
   finalisation.
6. If a trick-level timer expires with rotations pending or in an active
   combo, those unbanked points are lost.

This keeps rotation detection separate from combo banking. The rotation
system reports completed rotations and landing/finish outcomes; the scoring
system decides their point value.

Open questions:

- Does a 180-degree flip that lands upside down count as a rotation trick, a
  landing, or both? It is not a completed 360-degree rotation under the
  current decision.
- If the player completes rotations, hits a block, bounces and rotates again
  before top-surface contact or a checkpoint, is that one pending sequence
  or several?
- Pending rotations count as **one combo action for the sequence** in
  records, even though each spin adds increasing score.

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
  sixth distinct face is first touched.
- For now, six-face scoring is limited to **normal blocks**. Start, finish
  and checkpoint blocks are excluded. Block type is ultimately expected to
  be indicated by colour.
- Face contact should be lenient: if the player thinks they touched the
  face, it should normally count. No high minimum impact speed or long
  contact duration is intended.
- A face or checkpoint remains consumed for the level even if its unbanked
  combo points are later lost by falling.
- Final score calculation includes a breakdown of faces touched and
  additional points for face exploration. The all-six-faces bonus is part of
  that final breakdown rather than the live combo.
- Final-breakdown face points apply in both trick and goal levels, but only
  for successful/finalised results.
- Default final-breakdown face values for playtesting: **top 100, side 250,
  underneath/bottom 1000**. These are debug-menu tuning values. All-six-faces
  completion value is not yet specified.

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

When a clear face contact is detected on a normal block:

1. If that face bit is already set, award no further face points.
2. If it is not set, set it and emit one face-scoring event into the current
   combo.
3. If the mask becomes all six bits, record the block as complete for the
   final score breakdown. Do not emit the all-six-faces bonus into the live
   combo.
4. If the combo is later broken, the face bit and completion record remain
   consumed/recorded for the level, even though unbanked face points are
   lost. The final breakdown can still recognise faces touched and completed
   blocks according to the finalisation rules.

The mask and completion flag reset when a new level attempt starts. They do
not reset on respawn, combo expiry or combo break; otherwise the player
could farm the same faces repeatedly within one level.

Open questions:

- Are face values defined globally, per block type, or per level?
- All-six-faces completion value and whether live face-contact values use
  the same 100/250/1000 defaults as the final breakdown.
- Which future block types, indicated by colour, should participate in
  six-face scoring beyond normal blocks? To be decided when new block types
  are introduced.

### 3.3 Stable landings

Possible awards:

- Stable landing on the side of a block.
- Stable upside-down landing.
- Landing on a narrow or angled surface.
- Landing after a rotation, large drop, bounce or checkpoint crossing.
- Successful landing that banks pending rotation tricks.

A landing should be stable, not merely a momentary collision.

**Agreed direction:** stable-landing/stillness duration defaults to
**0.3 seconds** for playtesting. Velocity and other thresholds need tuning
and are good candidates for adjustable debug values.

Parameters that may be useful to expose in debug controls:

- Minimum stable-contact/stillness duration, default 0.3 seconds.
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
- All checkpoints are required and must be visited for successful goal-level
  completion; there are no optional checkpoints currently.
- Ordinary checkpoint points enter the unbanked combo.
- Checkpoint height/velocity bonuses and the goal time bonus are affected by
  combo multipliers.
- Velocity bonus uses overall speed, not only directional speed.
- Every ordinary checkpoint updates respawn to the most recently passed
  checkpoint; the player does not choose.
- Entering the final checkpoint before all required checkpoints are visited
  terminates the player's go and the score does not count.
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

Checkpoint “height” is the **magnitude of the vector separating the centres**
of the checkpoint block and player block at the time of passing the
qualifying checkpoint geometry: `|playerCentre - checkpointCentre|`.
Velocity bonus uses **overall speed**, the magnitude of the velocity vector:
`|velocity|`. Exact point coefficients/formulae remain debug tuning values.
Checkpoint points enter the unbanked combo and are affected by the combo
multiplier when the combo banks. The final time bonus is also
affected by the combo multiplier; on successful completion the active combo
is banked before final score calculation.

A checkpoint remains consumed for the level even if its unbanked points are
later lost by falling. The same applies to face points. Final score
breakdown may still recognise exploration, as described in section 3.2.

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
- **Combo interaction:** uncapped checkpoint bonuses enter a combo and are
  multiplied when it banks. Because the multiplier itself is currently
  uncapped, the result can grow much faster than the underlying height or
  velocity. This is accepted as potentially more interesting, but it makes
  formula choice and playtesting important.

Bill is open to player exploration here and does not currently see a need to
prevent every possible route to height or speed. Possible formula choices
that do not impose a hard cap include linear rather than exponential
formulae and height formula based on centre-separation magnitude. Directional velocity
and excluding bonuses from multipliers are no longer the chosen direction:
overall speed is used and bonuses are multiplied.

#### Checkpoint visibility and presentation

**Proposal:**

- Ordinary checkpoints use a clear gate, ring, beacon or banner geometry
  that shows where to pass through.
- After being visited, an ordinary checkpoint disappears, becomes
  translucent, changes colour, or otherwise visibly changes state.
- The final checkpoint uses a black-and-white chequered finish banner or
  equivalent finish-line presentation.
- If required checkpoints remain unvisited, the final checkpoint is
  dangerous: entering it terminates the go with no score counted. Its
  presentation should communicate that clearly, for example by dimming the
  chequered banner, using a warning state, or showing a
  remaining-checkpoint count nearby. It should not look safely inactive if
  entering it actually ends the attempt.
- Checkpoint state should be readable from a distance and in both portrait
  and landscape mobile layouts.

Open questions:

- Are checkpoints gates with a defined plane/direction, volumes that can be
  entered from any direction, or beacons above blocks?
- Does a visited checkpoint disappear completely or remain as a faint marker
  for navigation/respawn?
- How clearly should the final checkpoint warn that entering it early ends
  the attempt?
- Does an ordinary checkpoint update respawn even if crossed backwards or
  from an unusual direction? Current decision is every checkpoint updates
  respawn, but trigger-volume direction rules still need defining.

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
or every frame of sustained contact. There should be a series of debug-tunable
threshold values to register and classify impacts. Above the minimum
threshold, a formula based on the impact measure should keep awards
unbounded: bigger impacts award bigger scores. Normal landings should not
trigger impact scoring.

**Current decision:** recovery is broadly anything other than falling out of
the world. A qualifying large impact extends the combo; if the player does
not fall, continuing play counts as recovery for this purpose.

Open questions:

- Is impact severity based mainly on normal closing speed, applied impulse,
  overall speed change, or a combination?
- Does a glancing impact score differently from a head-on impact?
- Exact impact measure, threshold series and unbounded formula; these are
  debug tuning values and implementation choices for now.
- How is repeated short-drop impact farming limited if awards are uncapped?
  Minimum thresholds, normal-landing exclusion and event aggregation are the
  first protections.

### 3.6 Falling penalties

**Agreed decisions:**

- Penalty defaults to `max(1000, 10% of current score)`. Percentage is
  stored in level data; percentage and fixed minimum are debug tuning
  values.
- Score may go below zero.
- Falling breaks the combo and loses unbanked combo points.
- Banked points from completed combos are retained apart from the fall
  penalty.
- Player respawns at the most recently passed checkpoint, thrust is restored
  initially, timer keeps running, and gameplay continues.
- Respawn proposal: display `Respawn` fairly centrally while the player is
  locked out; the text disappears when control returns. Duration is a tuning
  question.

The fixed minimum of 1000 ensures falling can drive score negative even when
10% of current score is small, zero or negative. Implementation should treat
current score as banked score unless Bill decides otherwise, because unbanked
combo points are already discarded when the combo breaks. A possible future
silly achievement for a particularly bad negative score is noted but not
designed here.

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
5. Contact a top surface or stable-land, adding pending rotation points to
   the combo and possibly completing it.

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
  The fall penalty defaults to `max(1000, 10% of current score)` and banked
  score may go below zero.
- **Unbanked combo points:** base potential points accumulated by the current
  combo before the multiplier is applied. They are displayed as at risk and
  are multiplied and added to banked score only when the combo completes
  successfully.

The HUD and notifications should not present unbanked points as if they were
already secured. A display such as `Banked 1,250  Combo +640 x3` would make
the distinction clear, although the exact layout is not decided.

### How a combo completes or breaks

**Current decisions:**

- Combo timer expiry completes the combo successfully. The unbanked base
  points are multiplied and added to banked score, then combo state resets.
- Stable landing probably completes a combo immediately for now. A combo
  will typically end either because the player fails to perform another
  trick within the combo continuation time, or because the player
  deliberately stays still to bank it. This may be revisited after
  playtesting.
- Successful goal completion banks the active combo before final score
  calculation.
- Falling breaks the combo: unbanked points are discarded, the fall penalty applies, and the player respawns.
- Trick-level timer expiry during an active combo loses the unbanked points.
  The player is expected to watch the timer and finish the combo.
- Goal-level hard timer expiry is an unsuccessful run; unbanked points do
  not count and combo records are not updated.
- Entering the final checkpoint before all required checkpoints are visited
  terminates the go and the score does not count.
- Manual restart abandons the attempt; unbanked points do not count.

The interaction between top-surface contact for pending rotations and stable
landing completing the combo needs care: a mere top contact can add pending
rotations to the combo, while a stable landing can then complete and bank
the whole combo.

### Combo window

**Proposal:**

- A scoring event starts or extends a short combo timer.
- Another scoring event before expiry extends the combo.
- If no scoring event occurs before expiry, the combo completes and banks.
- The HUD communicates multiplier and time remaining.
- A large impact extends the timer.

Default playtesting values are a **0.6-second combo window** and
**0.3-second stillness/stable-landing duration**. Stillness is deliberately
shorter than the combo window. Both need playtesting: implementation should
check whether airborne rotations, checkpoint approaches and impact recovery
can realistically chain within 0.6 seconds. Pending rotations may need to
extend the window or count as combo activity, but that is not decided.
Deliberately staying still for 0.3 seconds is an intended way to bank a
combo, so stillness/stable-landing detection should not be treated as
accidental expiry.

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

**Current decisions:**

- A new combo starts with multiplier **1**.
- For each subsequent trick completed in the combo, **1 is added** to the
  multiplier.
- Anything performed in active gameplay counts as a completed trick/action
  for multiplier growth, including rotations, face contacts, checkpoints,
  impacts and landings when they emit scoring events.
- Each trick/action adds base points to the combo.
- When the combo banks, the combo score is multiplied by the multiplier.
- The multiplier has **no cap** currently; uncapped growth is considered
  more fun.
- Checkpoint height/velocity bonuses and the goal time bonus are affected
  by the multiplier because they enter the combo/final combo calculation.
- The all-six-faces bonus is not multiplied through the live combo because
  it belongs to the final score breakdown.

Open questions:

- How are passive or repeated contact events prevented from counting as
  “performed in active gameplay” and inflating the multiplier?
- Does the displayed unbanked value show base points, multiplied potential,
  or both base points and multiplier separately?
- With a 0.6-second combo window and uncapped multiplier, how are very rapid
  repeated impact/contact events prevented from creating absurd multipliers
  without removing the intended chaos?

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
| Timer expires | Finalise result; active unbanked combo is lost | Hard limit reached; run unsuccessful, combo records not updated |
| All required checkpoints visited, then final checkpoint | Not applicable | Bank active combo, award time bonus, add final breakdown and finalise score |
| Final checkpoint before requirements met | Not applicable | Terminate go; score does not count |
| Ordinary checkpoint | Scoring/respawn gate if present; points enter combo | Required, score once into combo, order does not matter, updates respawn |
| Fall out of world | Percentage penalty, combo breaks, respawn, continue | Percentage penalty, combo breaks, respawn, continue |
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
- Ordinary checkpoint points enter the unbanked combo.
- Checkpoint height/velocity bonuses and goal time bonus are multiplied.
- Face/checkpoint availability remains consumed even if unbanked points are
  lost by falling.
- Final breakdown may add face-exploration and all-six-faces points.

Remaining ambiguities are listed in section 11.

### 6.2 Best scores and records

**Agreed direction:** retain records per level, not only globally.

For goal-based levels, records include:

- Highest final score.
- Fastest completion time.
- Best combo by multiplied banked points.
- Highest combo by number of scoring actions.
- Highest banked multiplier.

For trick levels, equivalent records reflect the fixed time limit:

- Highest final score.
- Best combo by multiplied banked points.
- Highest combo by number of scoring actions.
- Highest banked multiplier.
- Fastest completion time does not apply because the level cannot be ended
  early and always runs to timer expiry.

**Agreed record rules:**

- Unbanked combos do not set records.
- A banked combo must be associated with a successful/finalised run to
  count. For goal levels that means successful completion; for trick levels
  it means the run reaches timer-expiry finalisation.
- A broken combo does not update combo records.
- A timed-out goal run does not update combo records.
- Highest combo counts all scoring actions, including impacts and face
  contacts.
- Levels hold a version and records hold that version, so records are tied
  to the level version they were set on.
- Records are stored in local storage initially.
- If a record version does not match the current level version, it should
  either not be displayed or be marked as an old build, for example
  `(OLD BUILD)`.
- Best combo points means the multiplied amount actually banked. Highest
  multiplier likewise means the highest multiplier that was banked.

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
    highestBankedMultiplier: 9,
    updatedAt: '2026-12-16T14:13:00Z'
}
```

For a trick level, `fastestCompletionSeconds` would be absent or null.

Ambiguities to resolve:

- Are records synchronised later, or remain local only? Local storage is the
  initial decision; no backend is assumed.
- Old-version records may be hidden or marked `(OLD BUILD)`; exact
  presentation is undecided.
- Negative-score records or a worst-score achievement are deferred to later.
- Pending rotations count as one combo action for the sequence.

### 6.3 Debug controls and telemetry

**Agreed direction:** the debug interface remains desktop-only. It may be
split into two areas, and parts that no longer serve a useful purpose may be
removed.

#### A. Debug controls / value editing

**Proposal:** a controls area for adjustable physics and gameplay values,
such as:

- Existing thrust upward velocity, usage, regeneration and cut-off.
- Stable-landing duration and velocity/angular-velocity thresholds.
- Top-surface contact duration for pending rotations, including instant.
- Whether thrust is restored after respawning.
- Combo window and scoring values during tuning.
- Fall penalty percentage and fixed minimum override for testing, without
  changing level data.
- Checkpoint height/overall-speed and time-bonus formula parameters.
- Face and final-breakdown values.
- Impact threshold series and formula parameters.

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

Current debug cleanup direction:

- Performance section is worth keeping, but minimum FPS can be removed.
- Player, player movement and camera sections do not currently provide much
  value and are candidates for removal or replacement by more relevant
  telemetry.
- Exact replacement telemetry is an open question and can be decided per
  implementation step based on need.
- Thrust controls belong in debug controls; collision/game-state/performance
  information belongs in telemetry if retained.

### 6.4 Pause and frame stepping

**Proposal:** investigate desktop debug controls for:

- Pause/resume.
- Single-frame stepping.
- Advancing ten frames at a time.

Agreed shortcuts for now:

- `G`: pause/resume.
- `H`: advance one frame, only while paused.
- `J`: advance ten frames, only while paused.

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
progress, discard unbanked combo points, apply the level's percentage/fixed-minimum fall penalty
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
impact awards use debug-tunable thresholds and an unbounded formula above
the minimum; normal landings should not trigger impact scoring.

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
discussed in section 3.4.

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
implementation list; they are recorded as open questions in section 11. The
most important are passive/repeated events inflating the uncapped multiplier,
combo-window/stillness tuning, checkpoint bonus coefficients and impact
thresholds/formula. Step 1 defaults are now sufficient to start Step 2 and
Step 3 if values are parameterised.

---

## 10. Suggested implementation order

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

- Remove health dependencies listed in section 7.1.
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

- Add world-to-screen projection.
- Add pooled floating notifications with a visible cap and merging.
- Show pending rotation count during spinning.
- Add persistent banked score, unbanked combo points, multiplier and expiry
  indication.
- Make banking, breaking and trick-timer combo loss visually distinct.
- Test portrait, landscape and desktop layouts.

### Step 6: Implement rotation and airborne tricks

- Add airborne/contact state.
- Integrate delta-quaternion rotation regardless of axis.
- Increment visible pending rotation count for each completed rotation.
- Add pending rotations to the combo on top-surface contact, ordinary
  checkpoint crossing or successful final completion.
- Handle reversal, multiple rotations, contact transitions and falling.

### Step 7: Implement face, impact and stable-landing awards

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
  only; hide or mark old-version records `(OLD BUILD)`.
- Add explicit game states and repeatable level load/unload.

### Step 10: Improve debug workflow

- Split desktop debug controls from telemetry.
- Keep performance section without minimum FPS.
- Remove or replace low-value player, player movement and camera sections.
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

## 11. Remaining questions and implementation readiness

Yes: Step 1 is clear enough to start implementing Step 2 (contact identity
and gameplay events) and Step 3 (banked/unbanked scoring state). Remaining
items are tuning values or implementation safeguards, not design blockers,
provided defaults are parameterised in debug controls.

Questions to answer during implementation/playtesting:

1. Does “current score” in `max(1000, 10% of current score)` mean banked
   score only? Practical interpretation is yes, because unbanked combo points
   are already lost when falling breaks the combo.
2. How are passive or repeated contact events prevented from counting as
   active-gameplay tricks and inflating the uncapped multiplier?
3. Do pending rotations extend the 0.6-second combo window?
4. What point coefficients convert checkpoint centre-separation magnitude and
   overall-speed magnitude into bonuses?
5. What is the all-six-faces completion value, and do live face-contact
   values use the same 100/250/1000 defaults as final breakdown?
6. Which future block types participate in six-face scoring? To be decided
   when those types are introduced.
7. Exact impact measure, threshold series and unbounded formula, ensuring
   normal landings do not trigger impact scoring.
8. Respawn lockout duration.
9. Exact replacement debug telemetry, to be decided per implementation step.
10. Negative-score records or worst-score achievement, deferred to later.

---
## 12. Conclusion

The agreed direction now has a clear scoring shape: banked score is secured,
combo base points are at risk until the combo completes and are then
multiplied without a cap, falling applies `max(1000, 10% of current score)` and breaks the combo, trick-timer expiry loses an active combo, successful
goal completion banks it, rotations count regardless of axis and normally
need top-surface contact or a checkpoint to enter the combo, normal-block
faces score once per level with all-six completion in the final breakdown,
all checkpoints are required in any order and score once into the combo with
uncapped height/overall-speed bonuses, early final-checkpoint entry ends the
go with no score counted, and goal levels add a hard timer and multiplied
time bonus.

The existing physics can support this direction. Ammo.js exposes enough
contact information for block identity, face detection, impact scoring and
stable-landing detection, although edge/corner face classification needs
confidence and hysteresis because face points are once per level and should
be lenient when the player clearly believes they touched a face.

Step 2 adds the first reliable gameplay event layer: who contacted
what, on which face, at what overall speed, whether contact has just begun,
whether the player is airborne, how many rotations are pending, and whether
a checkpoint was crossed. Once those events exist, banked/unbanked scoring,
combos, notifications, records and debug telemetry can be built and tested
independently.

Health removal remains feasible and contained. The current completion-only
score, single checkpoint boolean, grounded heuristic, global fall threshold
and combined debug HUD are the main existing behaviours that need deliberate
replacement.
