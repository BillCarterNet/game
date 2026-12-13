# A game

A browser platform game built with Three.js and Ammo.js.

Level 1, **First Steps**, is a course of twelve blocks. Reach the gold finish
block before the 75-second timer runs out. The blue block halfway through is a
checkpoint; pale-blue blocks are slippery and purple blocks are bouncy.
Falling respawns you at the start or checkpoint and costs five seconds.

## Controls

- **WASD** or arrow keys: move
- **Space**: jump
- **Shift**: thrust
- **R**: restart
- **F**: toggle the debug display
- **T**: toggle camera follow

Touch controls appear on devices with a coarse pointer.

## Installation

After cloning, run:

```sh
npm install
```

## Execution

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

The tests check the level layout and jump reachability, movement arithmetic,
scoring, and a small headless Ammo.js simulation in which the player settles
on a block and jumps.
