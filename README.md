# A game

A browser platform game built with Three.js and Ammo.js.

Level 1, **First Steps**, is a course of twelve blocks. Reach the gold finish
block before the 75-second timer runs out. The blue block halfway through is a
checkpoint; pale-blue blocks are slippery and purple blocks are bouncy.
Several platforms are angled, the coloured blocks use reflective
environment mapping, and the player slab can tip when its centre of
gravity moves beyond an edge.
The player is indestructible: impacts do not cause damage. Falling breaks
your combo, deducts the larger of 10% of banked score and 1000 points
(score can go negative), and respawns you at the start or most recent
checkpoint with thrust restored. The timer keeps running during respawn.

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
simultaneously. The mobile HUD rearranges into a compact strip, and the debug
display remains desktop-only.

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
desktop debug display also shows scoring state, recent gameplay events and active block
contacts. Step 3 scoring/combo state exists as testable logic with debug
telemetry. Completed airborne rotations show as pending and convert to
combo points on a top-surface landing, ordinary checkpoint or finish.
Floating notifications and a combo HUD show banked/unbanked points,
multiplier and combo expiry;
Touching new faces of normal blocks and hard impacts also score into the
combo, an edge landing scores 2500, and a stable landing banks the combo.
Checkpoints are fly-through trigger volumes, all required in any order,
scoring once into the combo with height/speed bonuses; visited checkpoints
turn green, the finish has a chequered banner, and reaching it early ends
the run with score not counted. Goal/trick finalisation, a final score breakdown and per-level local records are implemented.

Completion shows three screens: banked score breakdown by category (all lines, including zeroes), bonus breakdown, then final score and records, with Back bottom-left and Next/End bottom-right.
