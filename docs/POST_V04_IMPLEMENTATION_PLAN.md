# Block Post-v0.4 Implementation Plan

**Status:** Ordered plan only. Nothing in this document is implemented
unless a step is marked DONE. The design ideas come from
`docs/GAMEPLAY_OUTSTANDING_QUESTIONS.md` items 43–47 (Bill and Muse,
30 December 2026); those items remain the record of the discussion and
of what is still undecided. This document turns them into a sequence
that can be commissioned one step at a time.

**Date:** 30 December 2026
**Branch workflow:** Work on `development`; promote to protected
`master` only by pull request when Bill asks for a release. Each step
below is one commission: implement, test, bump the build badge (game
code only), push, verify on the development preview in portrait
(including level switches), and report commit/tests/badge/limitations.
Bill's mobile playtest verdict gates the next step wherever a step
changes feel, difficulty or readability.

## Where we are

- v0.4 is in production (29 December 2026). Development has the
  player-centred HUD (item 45, DONE 30 December 2026, badge
  `DEV · 30 Dec 14:15 · v0.4`): top HUD removed, session score under
  the left end of the thrust bar, time under the right end, per-level
  `hudElements` switches resolved into `gameState.hudElements`
  (T1/T2 show only the thrust meter), HUD kept clear of the slab via
  its projected corner bounding box.
- Levels: T1 Thrusting Across, T2 Thrusting Up (tutorials: no timer,
  no fall penalty, resting spawn, gated intro screens), E1 First
  Steps, E2 Steeper Steps, E3 Sideways (slippery/bouncy), E4 Acid
  Trip (moving sliders/spinner).
- Current progression (24 December decisions): tutorials always
  available in any order and skippable, E1 open, levels unlock
  sequentially within a difficulty, M1 after all Easy, H1 after all
  Medium. Completion criteria are compositional and **all** criteria
  must be met to unlock the next level or register a high score.
- Bill's loose plan: build more levels and block types and more
  tutorials in parallel, so mechanics do not accumulate faster than
  explanations.

## Decisions needed from Bill

These block the steps named. Everything else in the plan can proceed
on the defaults stated, which Bill can overturn at any commission.

- **D1 (blocks Step 2):** Adopt soft-mandatory core tutorials,
  reversing "E1 open, tutorials skippable"? Proposed form: a new
  player starts with T1 selected, E1 locked until the core tutorials
  are complete; menu/options/level-select previews stay reachable;
  tutorials replayable for practice; Options → Testing Unlock all
  remains the development bypass.
- **D2 (blocks Step 2):** Which tutorials are the mandatory "core"
  set as the catalogue grows? Proposed: only foundational tutorials
  gate E1; later mechanic tutorials gate the first level that needs
  that mechanic; the high-score unlock, once earned, latches and
  never re-locks when a new tutorial is added.
- **D3 (blocks Step 2):** Existing players: anyone who has already
  completed E1 (or has tutorial records) is grandfathered — core
  tutorials count as done and high scores count as unlocked? Proposed
  yes; no records are precious yet, but re-locking a returning player
  would be hostile.
- **D4 (blocks Step 3):** Tutorial challenge mode: does it restore
  the normal fall penalty, and does relaxed learning/practice mode
  remain selectable after unlocking? Proposed: fall penalty on,
  practice mode retained.
- **D5 (blocks Step 1):** Next-level button set and boundary
  behaviour. Proposed: on the final completion screen, Next Level
  (primary, only when the next level is actually unlocked), Replay
  and Main Menu; "next" follows catalogue order across categories
  (last tutorial → E1, last Easy → M1 when it exists); if the next
  level is still locked because criteria were not all met, no Next
  Level button.
- **D6 (blocks Step 5):** Tutorial order. Bill's initial order was
  goal placement → checkpoints → edge touching → combos → rotations →
  edge landings → block types. Proposed reorder: goal placement →
  combos → checkpoints → face touches → rotations → edge landings,
  because combos are the umbrella system the others feed into; and
  block-type tutorials sit just before the first level using the type
  rather than all at the end. Also settle terminology: current
  scoring has face touches, not literal edge touches.
- **D7 (blocks Step 7):** Checkpoint angular-momentum scoring is a
  new mechanic, not a tutorial for the existing one. Adopt it (and
  with what feedback showing spin contributed), or teach checkpoint
  scoring as it stands (base + centre separation + overall speed)?
- **D8 (blocks Step 9):** Slippery/bouncy (E3) and moving (E4) block
  types already appear in levels. Add their tutorials retrospectively
  before those levels in the unlock chain, or only teach new block
  types from now on?

## Step 1 — Next level from the completion screen (item 46)

Small, independent, and it makes every later step's flow better
(T1 → T2 → E1 without menu trips once tutorials are mandatory), so it
goes first. Needs D5.

- Extend `nextLevelId` in `public/js/progression.js` to follow
  catalogue order across categories, not just within a category.
- Final completion screen gains Next Level / Replay / Main Menu
  (player text in `public/js/strings.js`); Next Level only when the
  next level exists and is unlocked for this player.
- Loading the next level runs its intro screens and loading cover as
  normal; input guards so held THRUST/Enter cannot click through
  (reuse the completion-nav ready delay).
- Tests: next-level resolution at category boundaries, locked-next
  hides the button, final level has no Next Level.
- Verify: complete T1 (teleport debug) → Next Level loads T2 with
  intros; complete E4 → no Next Level; level switches still work.

## Step 2 — Soft-mandatory core tutorials + high-score unlock (item 43)

The progression change everything else hangs off. Needs D1–D3.

- Level definitions gain a `coreTutorial` marker (or equivalent) so
  the mandatory set is data, not hard-coded ids; validation covers it.
- `isUnlocked`/`unlockRequirement` in `progression.js`: E1 requires
  all core tutorials complete; new player default selection is the
  first incomplete core tutorial. Menu, options and level-select
  previews remain reachable; locked levels still preview with SELECT
  greyed out.
- High-score latch in progression state: until all core tutorials are
  complete, tutorial runs register no records and show a simple
  completion screen (no breakdown/record table); finishing the last
  core tutorial announces high scores are unlocked; afterwards
  tutorial replays show the full post-level screens and level select
  shows their records. The latch never re-locks (D2).
- Grandfathering per D3, using existing completed-level/record data,
  read never rewritten.
- `hudElements` per tutorial reviewed so elements switch on as they
  are taught (T1/T2 thrust meter only today).
- Tests: fresh player locked out of E1, completing core set unlocks
  E1 and latches high scores, adding a tutorial does not re-lock,
  grandfathered state, Unlock all still bypasses.
- Verify: Reset progress → T1 selected, E1 locked with requirement
  text; complete T1/T2 (teleport) → unlock announcement, E1 open,
  tutorial records now register.

## Step 3 — Timed tutorial challenge mode (item 44)

Depends on Step 2's latch: challenge mode is what a tutorial becomes
once its high scores are unlocked. Needs D4.

- Tutorial level definitions gain a challenge time limit; validation
  currently requires tutorial `timeLimitSeconds: null`, so the rule
  becomes "learning mode untimed, challenge mode timed" deliberately,
  not by accident.
- Mode selection per D4 (proposed: after unlock, PLAY starts
  challenge mode; practice/learning remains selectable). Announced at
  unlock: "High scores unlocked — tutorials now have timers."
- Timer duration and the 500-points-per-remaining-second time bonus
  calibrated together; starting playtest default ~30s for T1/T2.
  A timer bounds score farming rather than eliminating it.
- Fall penalty in challenge mode per D4.
- Tests: learning mode registers no records and has no timer;
  challenge mode times out, registers records only when all criteria
  met; mode choice persists sensibly.
- Verify: unlocked T1 shows timer in HUD (time element switches on),
  timeout behaves, practice mode still relaxed.

## Step 4 — Tutorial completion criteria infrastructure (item 47 groundwork)

Each new tutorial must require performing the taught event, not only
reaching the goal. Build the mechanism once before authoring levels.

- Use/extend compositional `completion.requiredEvents` so a tutorial
  can require named scoring events (e.g. a banked combo, a checkpoint
  crossing, a face touch, a rotation, an edge landing) with counts.
- Completion screen/feedback when the goal is reached but the taught
  event has not happened yet (what remains, in player strings).
- Debug telemetry shows required-event progress for authoring.
- Tests: criteria evaluation for each event kind, all-criteria rule
  still gates unlocks and records.

## Steps 5–10 — Tutorial curriculum (item 47)

One tutorial per commission, in the order settled by D6 (proposed
order below). Each step: level definition + intro screens (one
sentence per line, lesson footer), `hudElements` switched on as
taught, completion criterion from Step 4, catalogue placement and
unlock gating per D2, tests, preview verification, Bill's playtest
verdict on difficulty/wording before the next.

- **Step 5 — T3 Goal placement:** start stand and goal block very
  close together; teaches stationary-inside-the-edges completion and
  centre/alignment bonuses. Criterion may need a minimum
  centre/alignment threshold, otherwise crossing is trivial; threshold
  frustration is the trade-off to playtest.
- **Step 6 — T4 Combos:** staged opening impact via per-level
  `spawnDrop`; teaches combo window, multiplier, banking vs breaking,
  fall breaking the combo. Combo HUD element switches on here.
- **Step 7 — T5 Checkpoints:** start, goal and 3–4 checkpoint blocks;
  teaches checkpoint scoring and respawn updating. Angular-momentum
  term only if D7 adopts it, with feedback showing spin contributed.
- **Step 8 — T6 Face touches:** top/side/underneath touches and the
  all-six-faces bonus (terminology per D6).
- **Step 9 — T7 Rotations:** rotations and their relation to combos;
  rotations HUD element switches on here. Block-type tutorials
  (slippery/bouncy, moving, and each future type just before its
  first level) interleave from here per D8.
- **Step 10 — T8 Edge landings:** first verify/tune detection
  (balanced on edge, up-dot 0.35–0.9, contact, low speed held 0.15s,
  2500 once per edge episode) using an angled block and debug
  telemetry as a test harness; teach it only once detection is
  trusted.

## Parallel track — levels and block types

Bill's loose plan is more levels/block types alongside tutorials.
Each new block type gets: mechanic + colour/identity, a tutorial
(Step 9 pattern) placed before its first level, then levels that test
and combine it. Candidate types already discussed but **not chosen**:
crumbling/falling, sticky, shape variety/ceilings/gates. New Easy
levels (E5+) and eventually M1 slot into the catalogue and unlock
chain without disturbing the tutorial steps. Music/SFX remain later:
one of Bill's acid tracks with 808/909-hit SFX.

## Standing checks for every step

- Player-facing text in `public/js/strings.js`; debug text hard-coded
  en-GB; no string combining desktop and mobile references.
- "Total score" means session score + bonus only.
- Level select shows only levels that exist.
- Badge/import-stamp bump for game-code builds; docs-only changes do
  not bump.
- Preview verification in portrait: badge matches (reload if stale),
  title → menu → PLAY → intro → HUD, portrait fills screen, level
  switches work, no ERROR box, populated HUD states checked
  explicitly. Passing tests alone do not prove the game starts.
- Known issues stay noted, not silently fixed in passing: suspected
  memory leak/stutters after long runs, game-over Retry possibly
  covered in portrait, `npm audit` still to rerun before any
  clean-audit claim.
