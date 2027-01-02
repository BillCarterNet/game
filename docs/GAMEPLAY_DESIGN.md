# Block Gameplay Design

**Status:** Living design document  
**Last updated:** 21 December 2026
**Scope:** Agreed gameplay direction, scoring rules, proposals and playtest
defaults. Implementation status lives in
[GAMEPLAY_IMPLEMENTATION_PLAN.md](GAMEPLAY_IMPLEMENTATION_PLAN.md); unresolved
decisions live in
[GAMEPLAY_OUTSTANDING_QUESTIONS.md](GAMEPLAY_OUTSTANDING_QUESTIONS.md).

This document uses these labels:

- **Agreed direction / agreed decisions** — design decisions Bill has stated.
- **Proposal** — an idea to prototype or discuss; not yet settled.
- **Current decision / starting value** — a playtest default that may change.

Exact point values and formulae remain tuning decisions unless explicitly
recorded below. Examples are illustrative.

Implementation note (v0.2 cleanup, 21 Dec 2026): Steps 1-10 are implemented.
Session score is banked score before bonus; total score means only
session score + total bonus. Combo window default is 3 seconds. Rotations
count in halves and each new-maximum half-rotation resets the combo timer.
Time/goal bonuses are post-level bonus, not multiplied through the combo.
Player-facing text is in `public/js/strings.js`; debug text remains en-GB.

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

The health system was removed in Step 4.

### Thrust

**Agreed direction (Bill, 27-28 Dec 2026):** thrust is a stacking
impulse by default — Bill liked the feel and four taps did not raise the
player a stupidly high distance — with a velocity/impulse toggle for
comparison (Options > Testing and desktop debug; impulse adds 5.2 per
activation, velocity mode sets a 5.2 floor, and a continued hold sustains
the floor while draining in both modes). Each engagement costs a minimum
activation charge (playtest default 16 of 100, six taps from full —
raised from four taps because six-face touches while keeping a combo
going were tricky), whether tapped or held. The charge includes the
first activationCost / usageRate seconds of a hold; holding beyond that
drains at usageRate (42/sec), so a full meter held continuously lasts
the same ~2.4s as before. Releasing forfeits unused paid burn. Thrust
cannot engage below the activation cost — the empty lockout comes free —
and in velocity mode pressing while already rising at or above the thrust
velocity neither engages nor charges. Regeneration is slow in the air
(10/sec) and faster in contact with a block (25/sec), so blocks matter as
refuelling points; later collectibles passed through may restore full
thrust. All values are debug-tunable playtest defaults. The HUD thrust
bar has activation ticks (one segment per activation charge) and turns
red below one activation charge.

### Spawn drop

**Agreed direction (Bill, 28 Dec 2026):** the odd drop on spawn is a
feature. The player spawns above the start block (`gameConfig.player.
spawn.heightOffset`, playtest default +3 for ~0.87s of airtime after
0.17s felt too quick; optional `downwardVelocity`, default 0, gravity
alone reaches impact speed; both debug-tunable) so landing is an
impact that starts a combo — get moving to keep it alive before stable
landing banks it.
Level start/restart only, not fall respawn. Impact awards use total
impulse across contact points (a flat landing spreads impulse, so the
per-point maximum almost never reached the 750 threshold); a gentle
drop stays below threshold, the spawn slam scores modestly.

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


---

## 2. Level completion criteria

Completion is compositional rather than a level-type enum (Bill, 24 Dec
2026). A level declares the conditions that apply, and all applicable
conditions must be met — all criteria gate both unlocking the next level
and registering a high score (Bill, 24 Dec 2026): if there is a goal,
reach it; if there is a timer,
beat it; if there are other criteria, meet them. A label such as "goal",
"trick" or "tutorial" may be derived from the structure for display, but
is not the source of truth.

- **Tutorial:** goal must be reached and a definable event or sequence of
  events must have occurred; no timer.
- **Normal goal:** goal must be reached within the time limit, plus any
  per-level criteria defined for that level (combo count, score, event(s),
  etc.).
- **Trick:** minimum score, no goal, within the time limit.

Still to settle before criteria beyond the current goal/trick modes are
implemented: goal reached before other criteria, trick completion at
minimum score vs timer expiry, which score a minimum compares against,
exact meaning of combo count, and required-event sequence behaviour after
falls/respawns. See docs/FRONTEND_IMPLEMENTATION_PLAN.md §3.2/§10.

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


### 2.2 Goal-based levels

**Agreed decisions:**

- Normal goal levels have a hard time limit defined in level data
  (tutorials are the exception: no timer, goal plus required event(s)).
- All required checkpoints must be visited for successful completion.
- Required checkpoints do **not** need to be visited in a prescribed order.
- The final/end checkpoint completes the level only when the other required
  checkpoints have also been visited. Reaching it before then terminates
  the player's go and the score does not count.
- The score counts only on successful completion.
- Completing the level awards a time bonus.
- Falling applies the level's percentage/fixed-minimum score penalty, breaks the combo, respawns the
  player and does not automatically invalidate the run.
- Ordinary checkpoints can be reached by flying through them; the
  player must not be required to land on one. The final goal is the
  exception (Bill, 29 Dec 2026, superseding fly-through completion):
  the level completes only when the whole slab is inside the goal
  block's four edges, landed on it, and stationary (linear and
  angular speed under the `gameConfig.checkpoints` final thresholds).
  Settling on the goal with checkpoints missing still terminates the
  go; passing through it does not. The goal speed bonus was
  removed the same day (near-zero by construction under the
  stationary rule), replaced by goal centre and goal alignment
  bonuses: up to 1000 each, falling linearly to 0 at 4.5 units
  from the goal centre / 45 degrees off straight. Alignment
  ignores which face is down (Bill, 29 Dec 2026): deviation from
  the nearest axis-aligned orientation, so flat upside-down or
  square on a side both read 0 degrees. The older goal height
  bonus was removed the same day — it rewarded distance from
  centre, fighting the centre bonus.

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

## 3. Proposed scoring categories

The categories in this section mix agreed decisions and proposals. None
should be implemented as isolated point increments scattered through the
physics loop. They should emit scoring events into a common scoring/combo
system, described in the combos section below and the implementation plan.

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
  stable-landing definition in the stable-landings section below.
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
   and banks immediately under the current tentative rule in the combos section below.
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
- Six-face eligibility is per level (`faceTouches: 'normal' | 'all'`).
  Default is normal blocks only; E1 experiments with **all blocks except
  start, checkpoint and finish** (Bill, 28 Dec 2026 — high combo counts
  were hard to reach with only two face-scoring blocks, and most E1/E2
  blocks did nothing). Bill liked it, so E1 was then spaced ~12% wider,
  every non-special block made normal type, angles raised to 18-45
  degrees, timer scaled to 84s and level version bumped to 4, so earlier
  records show as old-version.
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
  The fall penalty defaults to `max(1000, 10% of current score)`; in Step 3
  “current score” is implemented as banked score, because unbanked points
  are lost separately when the combo breaks. Banked score may go below zero.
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

Default playtesting values are a **3-second combo window** and
**0.3-second stillness/stable-landing duration**. Stillness is deliberately
shorter than the combo window. Both need playtesting: implementation should
check whether airborne rotations, checkpoint approaches and impact recovery
can realistically chain within 3 seconds. Pending rotations may need to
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

**Implemented (30 Dec 2026):** the HUD is fully player-centred. The old
top HUD is gone; banked session score sits under the left end of the
thrust bar and remaining time under the right end (white, scaling to red
over the last 15 seconds; swapped so a red bar is not misread as the time), slightly smaller than the combo/rotations text beside
the player. Per-level `hudElements` switches let tutorials reveal elements
gradually (T1: none of it; T2/T3: thrust meter only; T4/T5: thrust plus
only the taught skill's notifications via `visibleNotifications`, no score). Abbreviating large scores (23K) is a
later thought.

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

Remaining ambiguities are listed in [GAMEPLAY_OUTSTANDING_QUESTIONS.md](GAMEPLAY_OUTSTANDING_QUESTIONS.md).

### 6.2 Best scores and records

**Agreed direction:** retain records per level, not only globally.

For goal-based levels, records include:

- Highest final score.
- Fastest completion time.
- Best combo by multiplied banked points.
- Highest banked multiplier.

For trick levels, equivalent records reflect the fixed time limit:

- Highest final score.
- Best combo by multiplied banked points.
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


### 6.3 Debug controls and telemetry

**Agreed direction:** the debug interface remains desktop-only. It may be
split into two areas, and parts that no longer serve a useful purpose may be
removed.

#### A. Debug controls / value editing

**Proposal:** a controls area for adjustable physics and gameplay values,
such as:

- Existing thrust upward velocity, activation cost, usage and air/contact regeneration.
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

Debug cleanup already done:

- Player, player movement and camera sections were removed on
  16 December 2026.
- Gameplay events telemetry was added with a fixed-height panel.
- The Historic FPS graph is hidden rather than deleted, so it can be
  re-examined later.
- Performance figures remain visible; minimum FPS removal is still a
  possible tidy-up.
- Exact replacement telemetry can be decided per implementation step based
  on need.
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


---

## Design summary

Banked score is secured. Combo base points are at risk until the combo
completes and are then multiplied without a cap. Falling applies
`max(1000, 10% of current score)`, breaks the combo and respawns the player.
Trick-timer expiry loses an active combo; successful goal completion banks
it. Rotations count regardless of axis and normally need top-surface contact
or a checkpoint to enter the combo. Normal-block faces score once per level,
with all-six completion in the final breakdown. All checkpoints are required
in any order and score once into the combo with uncapped height (vertical
height of the player's centre above the checkpoint top, Bill 2 Jan 2027 —
not 3D centre separation), overall-speed and spin bonuses, no base value. Early final-checkpoint entry ends the go with no
score counted. Goal levels add a hard timer and multiplied time bonus.
