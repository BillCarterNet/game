# Block Post-v0.4 Implementation Plan

**Status:** Ordered plan only. Nothing in this document is implemented
unless a step is marked DONE. The design ideas come from
`docs/GAMEPLAY_OUTSTANDING_QUESTIONS.md` items 43–47 (Bill and Muse,
30 December 2026); those items remain the record of the discussion and
of what is still undecided. This document turns them into a sequence
that can be commissioned one step at a time.

**Date:** 30 December 2026; decisions D1–D8 clarified by Bill later
that day (D3 still open, see below)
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

## Decisions (Bill, 30 December 2026)

- **D1 — DECIDED yes.** Mandatory core tutorials, reversing "E1 open,
  tutorials skippable": a new player must complete all mandatory core
  tutorials before E1 unlocks. Menu/options/level-select previews
  remain reachable, tutorials are replayable for practice, and
  Options → Testing Unlock all remains the development bypass.
- **D2 — DECIDED: every T level is a mandatory core tutorial.** There
  is no separate "core" subset: any level in the tutorial category
  gates E1, so adding a tutorial extends what a new player must
  complete first. Block types are **not** taught in tutorials; they
  are introduced naturally in the E/M/H levels proper (for example
  E4 will probably be renamed "Moving blocks" as the moving-block
  introduction). Consequence to confirm at Step 2: whether the
  tutorial high-score unlock re-locks for existing players when a new
  T level is added, or latches once earned — Bill's "all current
  tutorials" framing suggests new players must do the new tutorial;
  existing players are D3 territory.
- **D3 — OPEN.** Existing players: Bill has shared the game with a
  few friends and thinks he mistakenly shared the development build.
  Options he is weighing: reset progress on every master deploy while
  leaving the unlock options in debug/testing, or leave everything as
  is and see what falls out. Muse's recommendation, for Bill to
  overturn: leave saved progress alone (a master deploy wiping
  progress would be hostile once there are real players, and records
  already carry level-version marking), grandfather anyone who has
  completed E1, and rely on Reset progress / Unlock all in
  Options → Testing for the friends on the development build. Blocks
  Step 2 only; Step 1 does not depend on it.
- **D4 — DECIDED yes** to the proposals: tutorial challenge mode
  restores the normal fall penalty, and relaxed learning/practice
  mode remains selectable after high scores unlock.
- **D5 — DECIDED for a first implementation**, to be fleshed out in
  playtesting: final completion screen has Next Level (primary, only
  when the next level is actually unlocked), Replay and Main Menu;
  "next" follows catalogue order across categories (last tutorial →
  E1, last Easy → M1 when it exists); no Next Level button while the
  next level is still locked because criteria were not all met.
- **D6 — DECIDED order:** goal placement → checkpoints → face
  touching → combos → rotations (and how rotations keep combos
  going) → edge landings. Bill's reasoning: combos link tricks
  together, so tricks come first — there is nothing to combo until
  some tricks are known. "Edge touching" was a typo for face
  touching. Block types are introduced in the levels proper (D2),
  not in tutorials.
- **D7 — DECIDED: implement checkpoint angular-momentum scoring**
  as part of the checkpoint tutorial step. The tutorial must explain
  everything that counts (distance, speed and spin); contributions
  can be tuned later, with the design aim that doing well on all
  three terms beats focussing on one.
- **D8 — DECIDED:** no instance of a block type may appear before
  that type has been introduced (in the levels proper, per D2). E3
  currently contains slippery and bouncy blocks that have not been
  introduced anywhere, so they should be cleaned out of E3 for now
  (Step 2a below) until slippery/bouncy get their own introduction
  level(s).

## Step 1 — Next level from the completion screen (item 46) — DONE

Implemented 30 December 2026 at Bill's go-ahead, badge
`DEV · 30 Dec 17:04 · v0.4`, tests 55/55. Final completion screen:
Next Level (primary, only when the next catalogue level exists and
is unlocked), Replay (intro screens show again, like Retry) and
Main Menu; Back still pages to screen 2. Layout revised
31 December 2026 at Bill's asking: all post-level buttons are one
vertical stack under the message panel (Next/Next Level/Retry
first, Back last), mimicking the main menu — nothing bottom
left/right or inside the panel. Game-over Retry/Main Menu use the
same stack, as do intro screens (Next/Start first, Back
last) since later that day; stack buttons are much darker than
main-menu buttons because they sit over the live scene.
Enter/Space on the final screen takes the primary action. Bill's
playtest verdict pending; D5 may be fleshed out from it.

Small, independent, and it makes every later step's flow better
(T1 → T2 → E1 without menu trips once tutorials are mandatory), so it
goes first. D5 decided for a first
implementation; expect playtest-driven fleshing out.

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

## Step 2 — Mandatory tutorials + high-score unlock (item 43)

The progression change everything else hangs off. D1/D2 decided;
D3 decided 31 December 2026: leave existing progress alone and
grandfather anyone who already completed E1 (Bill: invalidating
saves would not be a big thing, but Muse's recommendation for
now). Split into two passes at Muse's suggestion, Bill agreed
31 December: Pass 1 the gate (DONE 31 December; tutorials also unlock in
order, only T1 open at the start, Bill 1 January 2027), Pass 2 the
latch/records/simple screen/announcement (DONE 1 January 2027:
no tutorial records or breakdown pages pre-latch, last tutorial
announces high scores unlocked and itself registers no record,
replays register; latch never re-locks, grandfathered for
all-tutorial/E1 completers). Step 2 complete. High-score latch does
not re-lock when a new tutorial is added; new tutorials gate
only players who have not reached E1 yet.

- No `coreTutorial` marker needed: per D2 the mandatory set is simply
  every level in the tutorial category.
- `isUnlocked`/`unlockRequirement` in `progression.js`: E1 requires
  all tutorial levels complete; new player default selection is the
  first incomplete tutorial. Menu, options and level-select
  previews remain reachable; locked levels still preview with SELECT
  greyed out.
- High-score latch in progression state: until all tutorials are
  complete, tutorial runs register no records and show a simple
  completion screen (no breakdown/record table); finishing the last
  tutorial announces high scores are unlocked; afterwards
  tutorial replays show the full post-level screens and level select
  shows their records. Whether the latch re-locks for existing players when a new T level
  is added is the D2 consequence flagged above, to confirm with D3.
- Grandfathering per D3, using existing completed-level/record data,
  read never rewritten.
- `hudElements` per tutorial reviewed so elements switch on as they
  are taught (T1/T2 thrust meter only today).
- Tests: fresh player locked out of E1, completing all tutorials unlocks
  E1 and latches high scores, adding a tutorial extends the gate for
  new players,
  grandfathered state, Unlock all still bypasses.
- Verify: Reset progress → T1 selected, E1 locked with requirement
  text; complete T1/T2 (teleport) → unlock announcement, E1 open,
  tutorial records now register.

## Step 2a — Clean unintroduced block types out of E3 (D8) — DONE 1 January 2027

E3 is all normal blocks at wild orientations (25° to -80°, plus a
full 90° wall to thrust over, Bill's asking), level version 2 so
old records mark old version; catalogue audited — no slippery/
bouncy/step/narrow instances remain anywhere. Slippery/bouncy
still need introduction level(s) in the parallel track.


## Step 3 — Timed tutorial challenge mode (item 44) — CORE DONE 2 January 2027

Arbitrary starting limits (Bill: stop farming): T1 20s, T2 40s, T3 30s, T5 20s; full UI, fall penalty on. Practice-mode selection and unlock announcement wording still to do.

Depends on Step 2's latch: challenge mode is what a tutorial becomes
once its high scores are unlocked. D4 decided: fall penalty on in
challenge mode, practice mode retained.

- Tutorial level definitions gain a challenge time limit; validation
  currently requires tutorial `timeLimitSeconds: null`, so the rule
  becomes "learning mode untimed, challenge mode timed" deliberately,
  not by accident.
- Mode selection: after unlock, PLAY starts challenge mode;
  practice/learning remains selectable (D4). Announced at
  unlock: "High scores unlocked — tutorials now have timers."
- Timer duration and the 500-points-per-remaining-second time bonus
  calibrated together; starting playtest default ~30s for T1/T2.
  A timer bounds score farming rather than eliminating it.
- Normal fall penalty applies in challenge mode (D4).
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

One tutorial per commission, in the D6 order: tricks first, then
combos linking them. Each step: level definition + intro screens
(one sentence per line, lesson footer), `hudElements` switched on as
taught, completion criterion from Step 4, catalogue placement (every
T level is mandatory before E1, per D2), tests, preview
verification, Bill's playtest verdict on difficulty/wording before
the next. Note the consequence of D2: as T3–T8 land, the mandatory
pre-E1 set grows to eight tutorials, so each must stay short and
neither trivial nor difficult.

- **Step 5 — T3 Goal placement:** start stand and goal block very
  close together; teaches stationary-inside-the-edges completion and
  centre/alignment bonuses. Criterion may need a minimum
  centre/alignment threshold, otherwise crossing is trivial; threshold
  frustration is the trade-off to playtest.
- **Step 6 — T4 Checkpoints:** start, goal and 3–4 checkpoint
  blocks; teaches checkpoint scoring and respawn updating, and
  implements the angular-momentum term (D7): the tutorial explains
  everything that counts — height, overall speed and spin (height is
  vertical height above the checkpoint, no base value, Bill 2 Jan 2027)
  — and the formula is tuned so doing well on all three beats
  focussing on one. The tutorial completion table shows each contribution.
- **Step 7 — T5 Face touching:** top/side/underneath touches and the
  all-six-faces bonus.
- **Step 8 — T6 Combos:** now that tricks are known, link them:
  combo window, multiplier, banking vs breaking, fall breaking the
  combo; staged opening impact via per-level `spawnDrop`. Combo HUD
  element switches on here.
- **Step 9 — T7 Rotations:** rotations and how they keep combos
  going; rotations HUD element switches on here.
- **Step 10 — T8 Edge landings:** first verify/tune detection
  (balanced on edge, up-dot 0.35–0.9, contact, low speed held 0.15s,
  2500 once per edge episode) using an angled block and debug
  telemetry as a test harness; teach it only once detection is
  trusted.

## Parallel track — levels and block types

Bill's loose plan is more levels/block types alongside tutorials.
Per D2/D8, block types are introduced in the E/M/H levels proper,
not in tutorials: each new type gets an introduction level that
teaches it naturally (E4 → probably "Moving blocks"), and no level
before that introduction may contain the type. Slippery and bouncy
still need their introduction level(s) after the Step 2a E3 cleanup.
Candidate types already discussed but **not chosen**: crumbling/
falling, sticky, shape variety/ceilings/gates.

Bill's idea (31 December 2026): blocks that move **only when the
player interacts with them** — for example a block that rotates on
a horizontal axis driven by the player's contact/weight/impact,
rather than moving on its own cycle like E4's sliders/spinner.
Recorded so it is not forgotten; not designed or scheduled. Open
when designed: what drives it (landing position/torque, rolling
weight, impact force), direction and limits (free spin, rocking
range, ratchet steps), inertia/friction and whether it settles or
keeps moving, reset behaviour on fall/respawn, visual affordance
so players read that it is interaction-driven, kinematic vs dynamic
physics implementation, and combo/scoring implications. Per D2/D8
it would be introduced in an E/M/H level proper, with no instance
in any earlier level. New Easy levels
(E5+) and eventually M1 slot into the catalogue and unlock chain
without disturbing the tutorial steps. Music/SFX remain later: one
of Bill's acid tracks with 808/909-hit SFX.

## Later — pause menu (Bill, 31 December 2026)

Not yet designed or scheduled. Bill's use case: a player who loses a
combo may want to restart immediately without waiting for the timer
to run down. A pause menu would also be the natural home for
Resume / Restart / Main Menu (vertical stack, like the main menu and
the post-level buttons). Open when designed: how it is opened on
desktop (Escape/P?) and mobile (on-screen button, clear of joystick
and THRUST), freezing physics/timer/moving blocks and combo window
while open, input guards so held thrust/joystick cannot click
through on resume, and whether Restart shows intro screens (Retry
does; R quick-restart does not). R already quick-restarts on
desktop, so the gap is mainly mobile.

## Later — keyboard mapping for menus (Bill, 31 December 2026)

The vertical-stack menus work well; revisit keyboard mapping for
them later, including a keyboard mapping on the level select
screen. Open when designed: arrow/WASD navigation and focus
highlight in the stack and level select, Enter/Space activation
consistent with the completion screens' primary action, Escape/Back
behaviour per screen, and no clash with gameplay keys (thrust on
Space, R quick-restart) or held-key click-through between screens.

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
  memory leak/stutters after long runs, `npm audit` still to rerun
  before any clean-audit claim. (Game-over Retry covered in
  portrait was confirmed and fixed 30 December 2026 at Bill's
  asking, alongside a skip-to-next-checkpoint debug button that
  walks unvisited checkpoints in level order, then the goal.)
