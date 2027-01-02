# Block

A browser platform game built with Three.js and Ammo.js.

**Block v0.4** adds two tutorial levels, gated level intro screens,
real shadows, a reworked thrust meter and a fourth Easy level to the
v0.3 arcade front end (title screen, main menu, level select,
achievements and options). The tutorials are **T1 Thrusting Across**
and **T2 Thrusting Up**, start
and goal only, no timer or fall penalty — and four Easy levels: **E1 First Steps**, three flat normal blocks in a space
skybox with no checkpoint (45 seconds); **E2 Steeper Steps**, twelve
widely spaced all-normal blocks angled up to 45 degrees with one
checkpoint (84 seconds); **E3 Sideways**, a 90-second lateral route
with two checkpoints, slippery and bouncy blocks in a woodland skybox;
and **E4 Acid Trip**, orange moving blocks under an acid-sunset skybox —
two slide laterally and one spins on a horizontal axis across the level,
top moving towards the finish (75 seconds, one checkpoint).
Levels unlock sequentially. Level select is drawn from the level
catalogue, progression and per-level records persist in the browser, and
Options > Testing offers Unlock all levels and Reset progress for
playtesting. The blue blocks are checkpoints.
Several platforms are angled, the coloured blocks use reflective
environment mapping, and the player slab can tip when its centre of
gravity moves beyond an edge.
The player is indestructible: impacts do not cause damage. Falling breaks
your combo, deducts the larger of 10% of banked score and 1000 points
(score can go negative), and respawns you at the start or most recent
checkpoint with thrust restored. The timer keeps running during respawn.
Thrust gives a stacking impulse by default (Options > Testing can toggle
it to velocity-set for comparison): each press
costs a minimum activation charge (six taps from a full meter by default,
shown by the ticks on the thrust bar), holding drains the meter, and
thrust cannot engage at all below one activation charge. The meter
regenerates slowly in the air and faster in contact with a block, so
landing is also refuelling. The HUD is player-centred: the thrust meter
tracks below the player on screen, immediately above the trick
notifications, with session score under its left end and remaining time under
its right end (white, scaling to red in the last 15 seconds; swapped
so a red bar is not misread as the time);
combo and pending rotations sit beside the player. There is no top HUD.
Levels can switch individual HUD elements off (`hudElements` in the
level definition) so they arrive gradually through the tutorials —
T1 shows none of it, T2/T3 only the thrust meter, and T4/T5
only their own skill's notifications (`visibleNotifications`).

## Loading screen

The Carter Computing Company splash screen is included in `index.html`, so it
appears before Three.js, Ammo.js and the game module initialise. It uses an
indeterminate spinner rather than a percentage bar. The splash disappears
only when both conditions are met: Ammo.js and the game have initialised,
the level and player have been created and the first frame has rendered; and
at least four seconds have elapsed since the splash was displayed. If
initialisation takes longer than four seconds, the splash remains visible
until the game is ready. Startup failures replace the spinner with an error
message and a reload button.

## Controls

- **WASD** or arrow keys: move
- **Space**: thrust
- **R**: restart
- **F**: toggle the debug display and adjustable thrust settings
- **T**: toggle camera follow

On touch devices, use the analogue joystick at the bottom left to steer and
hold the large THRUST button at the bottom right to thrust. They can be used
simultaneously. The debug display remains desktop-only.

## Installation

After cloning, run:

```sh
npm install
```

## Hosted at
Master: https://block-8mx.pages.dev/
Development: https://development.block-8mx.pages.dev/

## Local Execution

Run:

```sh
npm start
```

Then visit <http://localhost:8081>.

`node localServer.js` also starts the game on port 8081.

## Tests

Run:

```sh
npm test
```

The tests check the level layout and thrust reachability, movement arithmetic,
scoring, gameplay-event face classification/tracking, and a small headless
Ammo.js simulation in which the player settles on a block, thrusts and tips
over an edge.

The small build badge shows environment, date, time and step so the build on
screen can be tracked against GitHub; it is not a release version. The
desktop-only debug display (F) has Telemetry and Tuning tabs, including
scoring state, recent gameplay events, active block contacts, tuning sliders,
pause/frame-step keys, reset tuning and reset high scores.

Scoring uses banked **session score** plus unbanked combo points. Combo and
pending-rotation indications sit beside the player; rotations count in halves,
each new half-rotation resets the 3-second combo timer, and the sequence
converts to combo points on a top-surface landing, ordinary checkpoint or
finish. Touching new faces of normal blocks and hard impacts also score into
the combo, an edge landing scores 2500, and a stable landing banks the combo.
Mid checkpoints trigger when any part of the player enters their volume, are
all required in any order, score once into the combo with height/speed
bonuses, and turn green when visited. The finish block has chequered front
and side faces; completion requires the whole slab inside the finish
block's four edges, landed and stationary — flying or sliding through
does not count — and settling on it before the checkpoints ends the run
with score not counted. The bonus rewards landing close to the goal
centre and square to it (whichever face is down). Physics pauses at
level end.

Completion shows three screens: session-score breakdown by category (all
lines, including zeroes), bonus breakdown, then session score + total bonus
= **total score**, with a Record / This run / Best table. Back is bottom-left
and Next/End bottom-right. Per-level local records are stored in the browser.

Player-facing text lives in `public/js/strings.js` for easy editing and
future localisation. Debug text remains en-GB in code.

## Documentation

- `docs/GAMEPLAY_DESIGN.md` — agreed gameplay/scoring direction.
- `docs/GAMEPLAY_IMPLEMENTATION_PLAN.md` — implementation steps and tracker.
- `docs/GAMEPLAY_OUTSTANDING_QUESTIONS.md` — unresolved decisions.
- `docs/FRONTEND_IMPLEMENTATION_PLAN.md` — front-end plan and status.
- `docs/POST_V04_IMPLEMENTATION_PLAN.md` — ordered post-v0.4 steps
  (from outstanding-questions items 43–47) and decisions needed.
- `docs/LEVELS_AND_BLOCKS.md` — how to add levels and block types.
- `docs/archive/` — historical snapshots, not current guidance.
