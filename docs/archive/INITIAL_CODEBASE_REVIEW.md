# Initial Codebase Review – Block


> **Archive note:** Historical snapshot — superseded by current README, gameplay design and implementation plan. Kept for provenance.
**Review date:** 15 December 2026  
**Branch reviewed:** `development`  
**Commit reviewed:** `00e50d43760ce586c64625a8fea13a6a543ad90c`  
**Production:** <https://block-8mx.pages.dev>  
**Development preview:** <https://development.block-8mx.pages.dev>

This is a read-only technical review. It describes the code as it exists on
`development` at the commit above. It does not assume that a function works
merely because it exists, and it distinguishes confirmed defects from risks,
limitations and suggestions.

## Executive summary

Block is a small, understandable browser game with a good core idea and a
better foundation than its age might suggest. The important parts are already
separated into recognisable modules: level data, player, platforms, camera,
input, HUD, debug display, configuration and game state. Level 1 is also
partly data-driven: `public/js/levels.js` describes twelve blocks, while
`public/js/newGround.js` turns those definitions into Three.js meshes and
Ammo.js rigid bodies.

The game is not yet structured as a reusable level engine. It is a single
level, created once when the page loads, with several mutable singleton
objects coordinating through shared state. That is adequate for the current
game, but it is the main obstacle to a level editor, multiple levels, moving
or falling blocks, reliable trick detection and richer scoring.

The highest-value next step is therefore not a rewrite and not an immediate
Three.js upgrade. It is a small runtime foundation:

1. Define a versioned level format and validate it.
2. Make level loading and unloading repeatable, including disposal of
   Three.js and Ammo.js resources.
3. Give every block a runtime identity and lifecycle, rather than treating
   blocks only as static scenery.
4. Replace loose boolean flags with an explicit game-state model.
5. Add contact and gameplay events so scoring, sound, tricks and block
   behaviour do not all have to be inferred in the main loop.

There are also several straightforward defects and maintenance issues:

- The debug FPS minimum is always zero because it is initialised to zero and
  only replaced by a smaller value.
- The debug display is updated every frame even when hidden.
- There is no loading or error state if Ammo.js, WebGL or a texture fails.
- Pressing `F` before the player has been created can throw an error.
- A focused debug slider prevents the normal keyboard controls, including
  `F`, from working until focus moves elsewhere.
- Shadows are configured on meshes but never enabled on the renderer or
  light, so they do not render.
- Only one checkpoint can ever be activated.
- The finish can trigger while the player is airborne above the finish block;
  landing is not required.
- Several Ammo.js temporary objects are not destroyed. This is mostly a
  one-off cost today, but respawning and future level rebuilding will leak
  WebAssembly heap objects.
- The vendored Three.js version is r115 and the code uses APIs that were
  deprecated or removed in later releases.
- Express is not required by Cloudflare Pages. It is only one way to serve
  the static files locally. The locked Express dependency tree is old and
  contains a known vulnerable version of `qs`, although that risk applies to
  running the Node server, not to the static Cloudflare deployment.

The proposed sequence in the original plan is broadly right, with one
important adjustment: **do not build the editor directly on the current
one-shot level creation code**. First make the game able to load, unload and
reload a validated level definition safely. The editor should then edit the
same format that the game consumes.

## Review method and limits

The review inspected:

- The tracked files on `development`.
- `package.json` and `package-lock.json`.
- The HTML entry point and every first-party JavaScript module.
- The CSS, server files, tests and asset layout.
- The branch state at the time of review.
- The production and development URLs sufficiently to confirm that both
  returned the game page and HUD text.

The existing test suite was run and all five tests passed. JavaScript syntax
checks also passed. `npm audit` could not be completed from the review
environment because the npm audit endpoint returned `403 Forbidden`; security
comments below therefore rely on the locked versions and published advisories,
not on a fresh audit report.

The Cloudflare dashboard settings are not stored in the repository. There is
no `wrangler.toml`, `_headers`, `_redirects`, Pages configuration or CI
workflow in the tracked tree. This review can confirm that the repository
contains a static site under `public/`, and that the supplied URLs serve the
game, but it cannot verify the dashboard's exact build command, output
directory or header settings from source alone.

## 1. Project structure

### 1.1 Repository layout

The tracked repository is small: 55 files, most of them images or vendored
libraries. The first-party browser modules total about 2,400 lines of
JavaScript, with a further 185 lines of tests.

```text
.
├── README.md
├── package.json
├── package-lock.json
├── server.js
├── localServer.js
├── tests/
│   └── game.test.mjs
└── public/
    ├── index.html
    ├── favicon.ico
    ├── css/
    │   └── game.css
    ├── images/
    │   ├── background.jpg
    │   ├── photo.jpeg
    │   └── environment_map/
    │       ├── arid_*.png
    │       ├── wood_*.jpg
    │       └── space_*.png
    └── js/
        ├── code.js
        ├── cssSetup.js
        ├── debug.js
        ├── environmentMap.js
        ├── eventHandlers.js
        ├── gameCamera.js
        ├── gameConfig.js
        ├── gameState.js
        ├── htmlSetup.js
        ├── hud.js
        ├── keyPresses.js
        ├── levels.js
        ├── newGround.js
        ├── newPlayer.js
        ├── playerMovement.js
        ├── skybox.js
        └── lib/
            ├── ammo.js
            ├── three.js
            └── readme.txt
```

There is no build step. The files under `public/` are the deployable site.
That simplicity is worth preserving for as long as it remains practical.

### 1.2 Entry points

#### Browser entry point

`public/index.html` is the browser entry point. It loads, in order:

1. `public/js/lib/three.js`, which creates the global `THREE` object.
2. `public/js/lib/ammo.js`, which creates the global `Ammo` factory.
3. `public/js/code.js` as an ES module.

The first-party modules use ES module imports, but Three.js and Ammo.js are
not imported. They are accessed as browser globals. This works, but it means
module dependencies are not fully visible from the import graph and the code
cannot be loaded in Node without first arranging compatible globals. The
tests avoid that problem by importing only the pure helpers, configuration,
level data and the CommonJS-compatible Ammo bundle.

#### Game entry point

`public/js/code.js` is the composition root and main coordinator. At module
load it:

- Builds the DOM through `htmlSetup.addHtml()`.
- Injects most CSS rules through `cssSetup.addCss()`.
- Registers the secondary keyboard handler in `keyPresses.process()`.
- Creates the Three.js scene, lights, renderer and clock.
- Registers the resize handler.

It then calls `Ammo().then(start)`. The `start()` function creates the
physics world, skybox, level, player and main input handlers, resets the
level to its pre-game state and starts `renderFrame()`.

#### Local server entry points

`server.js` is the package's `main` file and is run by `npm start`. It serves
`public/` with Express and listens on `process.env.PORT || 8081`.

`localServer.js` is a near-duplicate that always listens on port 8081. It is
not referenced by `package.json`; the README mentions it as an alternative.

#### Test entry point

`npm test` runs `node --test tests/*.test.mjs`. The single test file,
`tests/game.test.mjs`, checks level composition, thrust reachability,
movement normalisation, scoring arithmetic and a small Ammo.js simulation.

### 1.3 Module responsibilities

| File | Responsibility | Main relationships |
| --- | --- | --- |
| `public/js/code.js` | Composition, game loop, level reset, timer, checkpoint/finish/fall rules, physics stepping, collision impulse scan | Imports almost every other module |
| `public/js/levels.js` | Plain-data definition of level 1 and environment names by level number | Read by `code.js`, `newGround.js`, `newPlayer.js`, `skybox.js`, `environmentMap.js` |
| `public/js/newGround.js` | Converts block definitions into meshes and static Ammo bodies; answers “which block is under this position?” | Reads level data, config, state and environment map |
| `public/js/newPlayer.js` | Player mesh, physics body, movement, thrust, health, reset and debug axes | Reads level spawn, config, state, ground queries and movement helpers |
| `public/js/playerMovement.js` | Pure movement, thrust-duration and score calculations | Imported by player, main loop and tests |
| `public/js/gameCamera.js` | Perspective camera, follow smoothing, resize and render call | Reads camera configuration |
| `public/js/eventHandlers.js` | Movement, thrust, start/restart, touch controls and message click | Writes player direction and `gameState.startRequested` |
| `public/js/keyPresses.js` | `F` debug toggle and `T` camera-follow toggle | Writes game state and adds/removes player debug axes |
| `public/js/gameState.js` | Mutable singleton for run state, timer, score, falls, FPS and collision values | Read and written across the game |
| `public/js/gameConfig.js` | Mutable singleton for camera, physics, player, health and thrust settings | Read across the game; debug sliders write thrust values |
| `public/js/htmlSetup.js` | Creates HUD, message area, touch buttons, debug tables and thrust sliders | Reads state/config; writes config from sliders |
| `public/js/cssSetup.js` | Injects most layout CSS and updates health/thrust/FPS bar widths | Reads window configuration |
| `public/js/hud.js` | Copies state and player meters into the HUD every frame | Reads player/state, writes DOM through helpers |
| `public/js/debug.js` | Copies player, camera, collision, state and FPS values into debug tables every frame | Reads player/camera/state, writes DOM |
| `public/js/skybox.js` | Creates a large textured cube around the scene | Reads level environment name; creates objects at import time |
| `public/js/environmentMap.js` | Loads and caches one cubemap for reflective materials | Reads level environment name |
| `public/js/lib/three.js` | Vendored Three.js r115 global build | Used through global `THREE` |
| `public/js/lib/ammo.js` | Vendored Ammo.js/WebAssembly physics build | Used through global `Ammo` |

### 1.4 How the modules fit together

The dependency flow is broadly:

```text
index.html
  ├─ global THREE
  ├─ global Ammo
  └─ code.js
       ├─ htmlSetup / cssSetup / hud / debug
       ├─ eventHandlers / keyPresses
       ├─ gameState / gameConfig
       ├─ levels
       ├─ skybox / environmentMap
       ├─ newGround
       ├─ newPlayer
       └─ gameCamera
```

`code.js` is the only true orchestrator. Other modules communicate through:

- Direct imports of singleton objects.
- The shared mutable `gameState` object.
- The shared mutable `gameConfig` object.
- Player health and thrust stored as properties on the Three.js mesh.
- DOM element IDs created by `htmlSetup.js` and assumed by `hud.js`,
  `debug.js`, `cssSetup.js` and `keyPresses.js`.

This is easy to follow at the current size, but there is no explicit event
system or service boundary. For example, a future sound effect for landing, a
combo bonus for a flip and a falling-block trigger would all need to discover
the same contact in different places unless contact handling is centralised.

### 1.5 Assets and stray files

`public/` is about 33 MB, almost all of it environment images:

- `arid_*`: about 2.4 MB; used by level 1 for both skybox and reflections.
- `wood_*`: about 3.2 MB; named for a possible level 2 but not currently
  loaded because only level 1 exists.
- `space_*`: about 25 MB; named for a possible level 3 but not currently
  loaded.

The unused environment sets do not slow the current page load because the
browser is not asked to fetch them. They do increase repository and deployment
size. If they are kept for future levels, compressing the space PNGs or
converting them to a smaller web format would be worthwhile before they are
used.

Other observations:

- `public/images/background.jpg` is used as the game-area background. Once the
  WebGL canvas covers the area, it is mostly a loading/failure backdrop.
- `public/images/photo.jpeg` is tracked but not referenced by the game,
  README or tests.
- Several `.DS_Store` files are tracked. They are harmless but should not be
  in version control.
- `readme.txt` at the repository root is stale. It describes old next steps,
  some of which have since been implemented.
- `public/js/lib/readme.txt` says where Three.js and Ammo.js were obtained,
  but does not record exact versions, source commits, checksums or licences.
- `public/favicon.ico` exists. There is no explicit favicon link in
  `index.html`, but browsers normally request `/favicon.ico` by default.

## 2. Technology and dependencies

### 2.1 Runtime technology

| Technology | How it is used | Assessment |
| --- | --- | --- |
| HTML | Minimal shell in `public/index.html`; most DOM is created by JavaScript | Works, but there is no useful no-JavaScript or loading fallback |
| CSS | `public/css/game.css` plus rules injected by `cssSetup.js` | Split responsibility makes layout harder to reason about |
| JavaScript ES modules | First-party game modules | Good fit; no transpiler or bundler required |
| Three.js r115 | WebGL scene, meshes, materials, camera, skybox and reflective environment mapping | Used throughout; old vendored global build |
| Ammo.js | Bullet physics compiled to WebAssembly/JavaScript; rigid bodies, gravity, friction, restitution and contacts | Used throughout; exact version/provenance not recorded |
| DOM APIs | HUD, debug display, sliders, message area and touch controls | Appropriate for UI; currently updated more often than necessary |
| Node.js | Local static server and test runner | Not required in production |
| Express 4.17.1 | Static file serving in `server.js` and `localServer.js` | Only used locally; duplicated and outdated |
| Cloudflare Pages | Static hosting for production and development preview | Appropriate; Express does not run there |

### 2.2 `package.json`

`package.json` declares:

- Package name: `secondServer`.
- Version: `1.0.0`.
- Main file: `server.js`.
- Scripts: `npm start` and `npm test`.
- One runtime dependency: `express: ^4.17.1`.
- Licence: `ISC`.
- No `engines` field.
- No `type: "module"` field.

The missing module type causes Node to warn during tests because
`public/js/gameConfig.js` and other imported files use ES module syntax while
`server.js` is CommonJS. The tests still pass. Adding `"type": "module"`
without converting `server.js` and `localServer.js` would break the servers,
so this should be handled as a deliberate small change, not as a one-line
tidy-up.

The package name and empty description/keywords/author fields are not
functional problems, but they are signs that the package metadata has not
been revisited since the Glitch prototype.

### 2.3 Lockfile and Express dependency tree

`package-lock.json` is lockfile version 1. It pins Express 4.17.1 and 48
transitive dependency entries, including:

- `body-parser` 1.19.0
- `qs` 6.7.0
- `cookie` 0.4.0
- `debug` 2.6.9
- `path-to-regexp` 0.1.7
- `send` 0.17.1
- `serve-static` 1.14.1

The `^4.17.1` range in `package.json` would allow a later Express 4.x release
if the lockfile were regenerated, but the committed lockfile pins the old
tree. A normal install that respects the lockfile therefore reproduces the
old versions.

There are two old Dependabot branches in the repository:

- `dependabot/npm_and_yarn/express-4.17.3`
- `dependabot/npm_and_yarn/qs-and-express-6.11.0`

They are not part of `development`. Their existence confirms that dependency
updates were proposed but not adopted into the current branch.

### 2.4 Known security concern: `qs` 6.7.0

The locked `qs` 6.7.0 is affected by CVE-2022-24999 /
GHSA-hrpp-h998-j3pp. The advisory describes a specially crafted `__proto__`
query-string key that can cause a Node process to hang in typical Express use
cases; the fix was backported to `qs` 6.7.3 and included in Express 4.17.3.
See the [GitHub Advisory Database entry](https://github.com/advisories/GHSA-hrpp-h998-j3pp).

Context matters:

- This does **not** expose the Cloudflare Pages deployment, because Express
  and `qs` do not run there.
- It does matter if `server.js` or `localServer.js` is run on a machine and
  reachable by other people. Both servers listen without an explicit host,
  so Node's default binding may make them reachable beyond the local machine
  depending on the environment and firewall.
- The game itself defines no API routes and does not intentionally parse
  request bodies or query strings, but Express still installs its normal
  middleware stack.

The cleanest options are to update Express and regenerate the lockfile, or
remove Express entirely and use a dependency-free local static server or a
documented Python/Node one-liner for local development. Keeping an old public
web server dependency solely to serve static files is difficult to justify.

### 2.5 Three.js version and deprecated APIs

The vendored build reports `REVISION = '115'`. It is loaded as a global
script rather than as an npm dependency or ES module.

The code uses several APIs that are deprecated in r115 or removed later:

- `THREE.Geometry` in `newPlayer.createDebugAxes()`.
- `THREE.CubeGeometry` in `skybox.js`.
- `THREE.MeshFaceMaterial` in `skybox.js`.
- `THREE.ImageUtils.loadTextureCube()` in `environmentMap.js`.
- `THREE.RGBFormat` in `environmentMap.js`.

In the current build these still work, although the browser console warns
that `MeshFaceMaterial` has been removed in favour of a material array and
that `loadTextureCube` is deprecated in favour of `CubeTextureLoader`.
`THREE.Geometry` was removed from Three.js core in r125, so the debug axes
alone would break a straightforward library upgrade. The Three.js migration
guide is the relevant reference:
<https://github.com/mrdoob/three.js/wiki/Migration-Guide>.

This does not mean the game must be upgraded immediately. It does mean an
upgrade should be treated as its own tested change, with the deprecated API
uses replaced first or as part of that change. It should not be mixed into
the level-editor work.

### 2.6 Ammo.js provenance and lifecycle

Ammo.js is a 1.9 MB vendored file. The repository does not record:

- The Ammo.js version or source commit.
- The Bullet version.
- Whether the file is the asm.js or WebAssembly build variant beyond what can
  be inferred from the bundle.
- A checksum.
- The licence text.

That makes future replacement harder: a newer `ammo.js` file may have a
different initialisation or API surface, and there is no recorded baseline to
compare against.

Ammo objects are not ordinary JavaScript objects. Many are wrappers around
WebAssembly heap allocations and should be released with `Ammo.destroy()`
when ownership ends. The current code destroys a few temporary objects, such
as the velocity vector in `newPlayer.setVelocity()`, but leaves many others
undestroyed. Section 4.5 covers this in detail.

### 2.7 Is Express required for Cloudflare Pages?

No. Cloudflare Pages serves static HTML, CSS, JavaScript and images directly.
It does not run `server.js` as a long-lived Express process. Cloudflare's own
static HTML guide describes deploying the directory containing the site's
content, with no framework or build step required for a plain static site:
<https://developers.cloudflare.com/pages/framework-guides/deploy-anything/>.

For this repository, the deployable content is `public/`, because
`public/index.html` is the page and its assets are under `public/css`,
`public/js` and `public/images`. The exact Pages output-directory setting is
not in the repository, so it should be documented from the dashboard rather
than guessed in code.

Express is therefore only a local-development convenience. It provides an
HTTP origin so ES modules and textures are not blocked by browser file-origin
restrictions. Any static file server can do that job.

### 2.8 Deployment configuration gap

The repository contains no Cloudflare configuration file. That is not
necessarily wrong—Pages can be configured entirely in the dashboard—but it
creates a knowledge gap:

- A new contributor cannot tell from the repository which directory Pages
  publishes.
- Build command and branch settings are not reviewable in Git.
- Cache and security headers, if any, are not visible.
- The README lists the production URL but not the development preview URL or
  the branch workflow.

A short deployment note in the README would close most of this gap without
changing the hosting setup.

## 3. Game architecture

### 3.1 Initialisation and loading

Initialisation happens in two phases.

#### Phase 1: module load

When `public/js/code.js` is imported:

1. `htmlSetup.addHtml()` creates the game area, HUD, debug HUD, message area
   and touch controls.
2. `cssSetup.addCss()` injects layout rules into the loaded stylesheet.
3. `keyPresses.process()` registers the `F`/`T` keyboard listener.
4. The Three.js scene, lights, renderer and clock are created.
5. The renderer canvas is appended to the game area.
6. The resize listener is registered and `resizeRenderer()` is called.

Some imported modules also do work at load time:

- `gameCamera.js` creates the perspective camera immediately.
- `skybox.js` creates its geometry, six materials, six texture loads and mesh
  immediately.
- `gameState.js` and `gameConfig.js` create their singleton objects.

#### Phase 2: Ammo.js ready

`Ammo().then(start)` waits for the physics library to initialise. `start()`
then:

1. Creates a reusable `Ammo.btTransform`.
2. Initialises FPS history and starts a one-second interval.
3. Creates the physics world.
4. Adds the skybox to the scene.
5. Creates level graphics and physics and adds both.
6. Creates the player graphics, debug axes and physics body.
7. Registers movement/touch input.
8. Calls `resetLevel(false)` to enter the pre-game state.
9. Starts the animation loop.

There is no loading screen in the current `development` code and no
`catch` handler for Ammo initialisation. The HUD is visible before the game
is ready, while the message area remains hidden until the first frame after
`start()`. If WebGL creation throws, Ammo fails to initialise, or a module
fails to load, the user is left with a partial page rather than an
explanation.

Texture loading is also fire-and-forget. Skybox textures use
`THREE.TextureLoader().load()` without callbacks, and the reflective cubemap
uses the deprecated `loadTextureCube()` without a loading manager. The game
can start before those images arrive; materials simply update when textures
become available, assuming the requests succeed.

### 3.2 Main game loop

`renderFrame()` in `code.js` is the main loop. Each animation frame it:

1. Increments the frame counter.
2. Reads `THREE.Clock` delta time and clamps it to at most 0.05 seconds.
3. Updates FPS statistics.
4. Handles a pending start/restart request.
5. If the game is running:
   - Advances elapsed time and counts down the remaining time.
   - Decrements the reset grace period.
   - Calls `newPlayer.move(deltaTime)`.
   - Regenerates health and thrust.
   - Ends the game if time has run out.
6. Steps physics unless `gameState.pausePhysics` is true.
7. Scans collision manifolds for impulses and possible health loss.
8. If running and past the reset grace period:
   - Checks for checkpoint activation.
   - Checks for finish.
   - Checks for falling below the fall height or health reaching zero.
9. Updates the camera.
10. Updates the message area.
11. Renders the scene.
12. Writes the debug display.
13. Writes the HUD.
14. Requests the next animation frame.

The loop is understandable, but it mixes several responsibilities:
simulation, rules, presentation and diagnostics. It also runs physics in the
pre-game, level-complete and game-over states because `pausePhysics` is never
set anywhere. The player can therefore settle, tip or fall while a message is
shown. Starting the game resets the player, so this is not usually harmful,
but it is not an explicit design state.

Delta-time clamping prevents a long tab suspension from producing one huge
physics step. The trade-off is that below 20 FPS, game time runs slower than
real time because each frame contributes at most 0.05 seconds. That may be a
reasonable choice for a casual game, but it should be a documented decision
if timing and scoring become more competitive.

### 3.3 Three.js rendering and camera

The renderer is created with antialiasing enabled:

```js
let renderer = new THREE.WebGLRenderer({antialias: true});
```

The scene contains:

- A hemisphere light.
- A directional light.
- A 10,000-unit skybox cube.
- One group containing twelve platform meshes, edge lines and a finish
  beacon.
- One player box with edge lines and optional debug axes.

Platforms and the player use `THREE.MeshPhongMaterial` with:

- A base colour.
- Slight emissive colour.
- White specular highlights.
- The arid cubemap as `envMap`.
- `reflectivity` of 0.75 for blocks and 0.8 for the player.
- `THREE.MixOperation`, so the reflection is mixed with the colour rather
  than replacing it.

The same six arid images are loaded twice in different forms: once as
individual skybox textures and once as a cubemap for reflections. Browser
caching may avoid duplicate network transfer, but the GPU still receives
separate texture objects.

Meshes set `castShadow` and `receiveShadow`, but:

- `renderer.shadowMap.enabled` is never set.
- The directional light's `castShadow` is never set.
- No shadow camera is configured.

Consequently, no shadow maps are rendered. The flags are currently dead
configuration.

The camera is a perspective camera with a 70-degree field of view, near plane
0.1 and far plane 10,001. During play it follows a fixed offset from the
player—13 units above and 20 units behind—with frame-rate-independent
exponential smoothing. It looks at a point six units ahead of the player.
Pressing `T` toggles follow mode; when follow is off, the camera stays where
it is but continues to look at the player.

There is no camera collision, zoom, manual orbit, look-ahead based on
velocity, or level-specific camera framing. That is fine for the current
linear course, but a level editor will need a separate editor camera rather
than reusing the gameplay follow camera unchanged.

The game area is capped at 1280×720 CSS pixels and centred. The renderer size
is set from the game area, while CSS stretches the canvas to fill it. The
code does not set `renderer.setPixelRatio()`, so it uses Three.js r115's
default pixel ratio of 1. That favours performance but can look soft on
high-density displays.

### 3.4 Ammo.js physics world

`setupPhysicsWorld()` creates:

- `btDefaultCollisionConfiguration`
- `btCollisionDispatcher`
- `btDbvtBroadphase`
- `btSequentialImpulseConstraintSolver`
- `btDiscreteDynamicsWorld`

Gravity is `-12` on the Y axis, configured in `gameConfig.physics.gravity`.
That is weaker than Earth gravity and gives the slab a floatier feel.

Each platform is a static rigid body with mass 0 and a box collision shape.
Its position and rotation come from the level definition. Friction and
restitution depend on block type:

| Type | Friction | Restitution | Current behaviour |
| --- | ---: | ---: | --- |
| `start` | 1.2 | 0 | Green starting platform |
| `normal` | 1.2 | 0 | Ordinary platform |
| `step` | 1.2 | 0 | Ordinary platform with a different colour |
| `narrow` | 1.0 | 0 | Ordinary platform with a different colour |
| `checkpoint` | 1.2 | 0 | Sets respawn point once |
| `slippery` | 0.05 | 0 | Very low friction |
| `bouncy` | 0.5 | 0.8 | Restitution produces bounce with the player's restitution |
| `finish` | 1.2 | 0 | Ends the level when detected |

`step` and `narrow` are currently descriptive labels, not distinct physics
behaviours. Unknown block types silently fall back to the `normal` style in
`styleFor()`.

The player is a dynamic 3×1×3 box with mass 100. Angular movement is fully
enabled, so the slab can tip and roll. Damping is low, restitution is 0.85,
and continuous collision detection is configured with a motion threshold of
0.5 and swept sphere radius of 1.2.

`updatePhysics()` calls:

```js
physicsWorld.stepSimulation(deltaTime, 10);
```

It then copies the motion-state transform of every object in `rigidBodies`
to its Three.js mesh. Only the player is added to `rigidBodies`, because the
platforms are static. That assumption is central to the current design:
moving or falling platforms would need to be registered for transform sync
and given an update lifecycle.

### 3.5 Player movement and controls

Keyboard controls are:

- `WASD` or arrow keys: move.
- `Space`: thrust while held.
- `Enter`: start or play again.
- `R`: restart.
- `F`: toggle debug display and thrust sliders.
- `T`: toggle camera follow.

Touch controls provide left, forward, back, right and thrust buttons on
coarse-pointer devices.

Movement is velocity-based rather than force-based. In
`newPlayer.move(deltaTime)`:

- The current Ammo linear velocity is read.
- A target horizontal velocity is calculated from the input direction and
  normalised so diagonals are not faster.
- If there is horizontal input, the player's X/Z velocity is set directly to
  the target speed of 7.5 units per second.
- If there is no input and the player is considered grounded, horizontal
  velocity is damped exponentially.
- If there is no input in the air, horizontal momentum is preserved.
- If thrust is held and thrust remains, upward velocity is raised to at
  least 5.2 units per second and thrust is consumed at 42 units per second.
- Thrust regenerates at 16 units per second when the thrust input is not
  held.

This gives responsive control, but it bypasses some physics. Acceleration is
instant, air control is as strong as ground control, and a moving platform
would not naturally carry the player because the player's horizontal velocity
is overwritten while input is held. A sticky block would also need special
handling; simply increasing friction would have limited effect while velocity
is being set directly.

Health and thrust are stored on the player mesh as `playerGraphics.health`
and `playerGraphics.thrust`. That couples gameplay state to a rendering
object. It works for one player, but it makes the state harder to test,
serialise, reset independently or reuse in an editor preview.

### 3.6 Collision detection and handling

There are two separate collision-related mechanisms.

#### Physics contacts

Ammo resolves the actual rigid-body collisions: resting on platforms,
tipping over edges, sliding, bouncing and falling.

After each physics step, `detectCollisions()` scans every contact manifold
and every contact point. It records the largest applied impulse. If the game
is running and a contact impulse exceeds 250, it reduces health by
`10 * deltaTime` for that contact point.

The scan does not identify:

- Which bodies collided.
- Which block type was involved.
- The contact normal or position.
- Whether contact has just begun or ended.
- Whether the player is grounded.

Health loss is therefore applied per contact point, not per impact event. A
landing that generates several contact points can lose health several times
in one frame, and a sustained contact above the threshold can continue to
drain health. Health also regenerates at 10 units per second while the game
is running, which may mask the effect.

If health reaches zero, the main loop treats it like a fall: it increments
falls, adds the five-second penalty and respawns the player with health and
thrust reset. There is no separate death or game-over state for health.

#### Geometric block queries

Checkpoint, finish and grounded checks do not use Ammo contacts. They use
`newGround.getBlockAtPosition()`, which tests whether the player's centre is
within a block's axis-aligned X/Z footprint and whether the player's nominal
feet height is within a range around the block's surface height.

For angled blocks, `surfaceHeightAt()` approximates the surface height from
`rotationX` or `rotationZ`. This is adequate for the current single-axis
rotations, but it is not a general oriented-box test:

- The footprint remains axis-aligned even though the block is rotated.
- The player's feet height is always centre Y minus half the player height,
  regardless of how the slab is tipped.
- Combined X/Z rotations are not handled as a true 3D plane/box query.
- A future `rotationY` would not be reflected in the query.

The grounded timer is set when a block is found within 0.35 units and
vertical velocity is no more than 1.0. It is a heuristic, not proof of
contact. It is used for movement damping and checkpoint activation.

The finish check uses the default query range of 1.6 units above the surface
and does not require grounded contact. Flying or falling through that volume
above the finish block completes the level.

### 3.7 Level and environment creation

`levels.js` contains one level object:

- Number and name.
- 75-second time limit.
- Spawn position.
- Twelve block definitions.

Each block defines centre `x`/`z`, width, depth, top height, type and
optional `rotationX`/`rotationZ` in degrees. This is a good start toward a
data-driven format. It is not yet a general level format because:

- There is no schema version.
- Blocks have no stable IDs.
- There is no validation.
- Thickness is global rather than per block.
- There is no Y rotation.
- There are no behaviour parameters for moving, falling or sticky blocks.
- There is no environment field in the level itself; environment selection is
  a separate switch on level number.
- `levels.getLevel()` silently returns level 1 for every unknown level.
- `eMapNameForLevel()` and `eMapFormatForLevel()` return `undefined` for
  level numbers above 3.

`newGround.createLevelGraphics()` creates one mesh and one edge-line object
per block, plus a translucent beacon over the finish.
`createLevelPhysics()` then creates one static Ammo body per block.

Creation is one-shot. There is no corresponding unload function:

- The old level group is not removed from the scene.
- Old physics bodies are not removed from the world.
- Geometries, materials and textures are not disposed.
- Ammo bodies, shapes and motion states are not destroyed.
- The player is not recreated or rebound cleanly.

Calling the creation functions again would therefore duplicate scenery and
physics bodies rather than replace the level. This is the single most
important architectural limitation for multiple levels and an editor.

### 3.8 HUD and game state management

`gameState` is a mutable object containing:

- Booleans: `preGame`, `gameRunning`, `levelComplete`, `gameOver`, `debug`,
  `objectFocus`, `pausePhysics`, `startRequested`.
- Level, score and falls.
- Frame and timing values.
- Checkpoint and reset-grace state.
- Collision impulse values.
- FPS history.

There is no explicit state machine. The booleans are mostly managed carefully
by `resetLevel()`, `finishLevel()` and `timeOut()`, but invalid combinations
are representable. For example, nothing in the type of the object prevents
`preGame`, `gameRunning` and `levelComplete` all being true; correctness
depends on every writer remembering the convention.

The HUD shows health, thrust, score, level, time remaining and falls.
`hud.write()` updates every value on every frame, including writing text and
bar widths even when they have not changed.

The message area has three states:

- Pre-game instructions.
- Level complete.
- Out of time.

The level name, initial time text and control instructions are hard-coded in
`htmlSetup.js`, rather than read from the current level definition. The score
is calculated only at completion from remaining time and falls; the HUD score
therefore remains zero throughout a run.

The debug display already exists. Pressing `F` shows player position,
rotation, movement input, camera position, collision impulse, basic state,
FPS information, a 50-bar FPS graph and four thrust sliders. The sliders
write directly into `gameConfig.player.thrust`, so changes take effect
immediately. They are not persisted and there is no reset-to-defaults button.

## 4. Code quality and potential issues

The findings below are grouped by confidence:

- **Confirmed bug:** the code demonstrably does the wrong thing or a feature
  cannot work as written.
- **Confirmed limitation:** the behaviour is clear from the code, even if it
  may currently be acceptable.
- **Potential problem:** the code creates a risk whose impact depends on
  future features, devices or content.

### 4.1 Confirmed bugs

#### B1. FPS minimum is always zero

In `gameState.js`, `fpsMin` starts at `0`. In `code.js`, it is only updated
when the current FPS is smaller than the stored minimum:

```js
if (gameState.fps < gameState.fpsMin) {
    gameState.fpsMin = gameState.fps;
}
```

A real FPS value cannot be below zero, so the minimum remains zero forever.
The debug display's “FPS (min)” value is therefore meaningless.

#### B2. Shadows cannot render

Platforms and the player set `castShadow` and `receiveShadow`, but the
renderer shadow map and directional-light shadow are never enabled. Either
shadows should be enabled and tuned, or the dead flags should be removed to
avoid implying a feature that is not active.

#### B3. `F` can throw before the player exists

`keyPresses.process()` is registered during module load, before Ammo has
initialised and before `newPlayer.createPlayerGraphics()` has run. If the
user presses `F` in that window, `newPlayer.addDebugAxesToPlayer()` tries to
call `.add()` on `playerGraphics`, which is still the placeholder object
`{}`. That throws a `TypeError`.

The same placeholder-object pattern makes other early calls unsafe. Player
creation state should be explicit, or secondary input should be registered
only after initialisation.

#### B4. Debug sliders trap keyboard control

`eventHandlers.js` and `keyPresses.js` ignore keyboard events from form
controls so that slider interaction does not trigger game actions. After a
user drags or tabs to a thrust slider, that slider keeps focus. Subsequent
`WASD`, `Space` and `F` presses are treated as form-control input and do not
control the game or close the debug display until the user clicks elsewhere
or moves focus.

This is understandable as a guard, but it needs a focus-management fix: for
example, blur the slider after pointer interaction, provide a close button,
or allow `F`/`Escape` to leave debug mode even from a slider.

#### B5. Only the first checkpoint can activate

`code.js` sets `checkpointReached` to `true` at the first checkpoint and
never resets it until the level is reset. The checkpoint condition requires
`!gameState.checkpointReached`. A level with two checkpoints would ignore the
second one. This is not visible in level 1, which has one checkpoint, but it
is a confirmed limitation of the current rule implementation.

#### B6. Finish does not require landing

The finish check calls `getBlockAtPosition()` with its default range and does
not check `newPlayer.isGrounded()`. The player's centre can be up to about
2.1 units above the finish surface—1.6 units above the nominal feet height
plus half the player height—and still complete the level. That may be
acceptable as a generous finish volume, but it should be a deliberate rule
rather than an accident of the query default.

#### B7. Duplicate DOM IDs in debug tables

`htmlSetup.createTable()` gives every table container the same ID,
`tableContainer`. Duplicate IDs are invalid HTML. Browsers still apply the
`#tableContainer` CSS rule to all of them, so the visual result works, but
the markup is fragile and inaccessible tooling may behave unpredictably. A
class should be used instead.

#### B8. Health and thrust bars assume a maximum of 100

`cssSetup.displayHealth()` and `displayThrust()` clamp values to 0–100 and
use the raw value as a percentage. They ignore
`gameConfig.player.health.max` and `gameConfig.player.thrust.max`. Changing
either maximum in configuration would make the HUD wrong. The current maxima
are both 100, so the bug is latent rather than visible.

#### B9. Server static path depends on the working directory

Both server files use:

```js
app.use(express.static('public'));
```

That path is relative to the process working directory, not to the server
file. Launching `node /path/to/game/server.js` from another directory makes
that mount point at the wrong `public/` folder. The explicit `/css`, `/js`
and `/images` mounts use `__dirname`, and `server.js` sends `index.html` by
absolute path, so much of the game may still load. The inconsistency is
nevertheless a real portability bug.

#### B10. Debug and HUD DOM work runs every frame

`debug.write()` is called unconditionally in `renderFrame()`, even when the
debug HUD is hidden. It performs dozens of `getElementById` lookups and text
writes, repeatedly allocates player position/quaternion objects, and updates
50 FPS bars. `hud.write()` also writes every HUD value every frame.

This is unlikely to be the main bottleneck for twelve blocks on a desktop,
but it is wasted work on every frame and will matter more on low-powered
mobile devices or in an editor with more UI.

### 4.2 Confirmed limitations

#### L1. One level, created once

There is no level unload/reload path. Multiple levels, an editor playtest
button and JSON level loading all require this to be built.

#### L2. Unknown levels and block types fail silently

`levels.getLevel()` returns level 1 for any unknown number. Unknown block
types use normal styling and physics. Silent fallbacks hide data errors,
which is particularly undesirable for user-created JSON levels. Validation
should report the problem instead.

#### L3. No loading, error or WebGL failure state

The page does not tell the user whether it is loading, ready or broken. There
is no `Ammo().then(...).catch(...)`, no WebGL context-creation guard and no
texture error reporting.

#### L4. Physics continues behind message screens

`pausePhysics` exists but is never set. The simulation runs before the game
starts and after it ends. A title screen, pause menu or editor will need an
explicit simulation state.

#### L5. Score is completion-only

The score is `remaining time × 10 − falls × 50`, calculated at the finish.
There is no live score, trick score, combo state, airtime measurement or
per-block reward. The architecture has nowhere obvious to record those events
yet.

#### L6. Camera is fixed to one course direction

The follow offset assumes travel generally toward negative Z. A level that
turns, loops back or requires looking sideways would still be viewed from the
same relative direction. The editor needs an orbit/free camera in any case.

#### L7. Configuration and state are mutable globals

Any module can write to `gameConfig` or `gameState`. Debug sliders already
mutate configuration. There is no validation, persistence, reset or change
notification. This is convenient now but will make editor settings, saved
preferences and reproducible tests harder.

#### L8. DOM structure is generated and addressed by string IDs

`htmlSetup.js` creates the UI, `cssSetup.js` injects most of its CSS, and
other modules assume exact IDs exist. There is no component boundary or
cached element reference. Renaming an ID requires searching the codebase, and
calling HUD/debug writes before setup would throw.

### 4.3 Potential gameplay and physics problems

#### P1. Grounded detection is approximate

The grounded heuristic can disagree with actual Ammo contact when the slab is
tipped, resting on an edge, touching the side of a block or standing on a
steeply angled surface. That affects movement damping and checkpoint
activation today. It would affect tricks, combos, sticky blocks and falling
blocks much more.

A contact-based grounded signal should use the contact normal: the player is
grounded when a contact normal points sufficiently upward relative to the
player. The geometric query can remain as a fallback or for editor picking,
but it should not be the authority for gameplay.

#### P2. Velocity overwriting fights platform behaviour

Setting horizontal velocity directly each frame makes movement predictable,
but it overrides friction, platform motion and external impulses while input
is held. Moving platforms will need either:

- Platform velocity added to the player's target velocity.
- A kinematic platform with proper contact friction and a less absolute
  player controller.
- An explicit “carried by platform” state.

Sticky blocks have the same issue. High friction alone may not feel sticky
if the controller immediately restores full speed.

#### P3. Collision health loss is not impact-based

Impulse is sampled after the physics step and health loss is scaled by frame
delta and contact-point count. The same landing can therefore produce
different health loss depending on contact generation and frame rate. If
health becomes an important mechanic, damage should be calculated from an
impact event, relative velocity or a capped impulse, once per landing.

#### P4. Fall height is global

`fallY: -14` is a single world-space threshold. A future level with a lower
section, a pit with a floor, or a tall vertical drop could either respawn too
early or leave the player falling for a long time. Fall/respawn volumes or a
per-level kill height would be safer.

#### P5. Continuous collision detection may not cover every case

The player has CCD enabled, but the swept sphere radius is smaller than the
slab's diagonal. At current speeds this is probably adequate. Faster thrust,
bouncy blocks, moving platforms or thinner editor blocks could still tunnel
or catch edges unexpectedly. This should be tested with the fastest intended
movement rather than assumed.

#### P6. Reset depends on a grace period

After respawn or restart, finish/fall checks are ignored for 0.3 seconds
because Ammo's motion state can report the pre-reset position for a frame.
The workaround is reasonable, but it also means a genuine finish or fall in
that window is ignored. A cleaner reset would synchronise the physics body,
motion state and mesh and then verify the transform before resuming rules.

### 4.4 Performance considerations

The current scene is small. Twelve platform meshes, twelve edge-line objects,
a beacon, a skybox and the player are not a heavy draw-call load. The main
performance concerns are waste and future scaling rather than an immediate
crisis.

#### Per-frame allocations

Examples include:

- `gameCamera.follow()` allocates two `THREE.Vector3` objects per frame.
- `newPlayer.getPosVector()` allocates a new vector on every call and is
  called several times per frame.
- `debug.write()` repeatedly calls position, quaternion and Euler getters.
- `newPlayer.move()` creates a plain velocity object each frame.
- `setVelocity()` allocates and destroys an Ammo vector each time it is
  called.

Individually these are small. Together they create avoidable garbage
collection pressure, especially on mobile devices.

#### DOM updates

HUD and debug writes should be cached and throttled. The debug display does
not need to update when hidden, and most values do not need 60 updates per
second. Text should only be written when it changes.

#### Materials and geometry

Every block creates its own geometry, material and edge geometry, even when
blocks share type and dimensions. That is fine for twelve blocks. An editor
level with hundreds of blocks would benefit from shared materials, cached
geometries by size, and possibly instancing for repeated static blocks.
Instancing should not be introduced prematurely if it complicates picking,
highlighting or per-block behaviour.

#### Textures

The arid skybox and reflection cubemap duplicate the same six images as
separate GPU textures. A single cubemap could be used for both the scene
background/skybox and material environment map, subject to the Three.js
version in use. The unused wood and space sets should be compressed before
use; the space set alone is about 25 MB.

#### Renderer settings

Antialiasing is enabled and the canvas is capped at 1280×720 CSS pixels.
Pixel ratio is left at 1. That is a sensible performance default, but the
trade-off should be conscious: high-density displays get a softer image, and
there is no quality setting.

### 4.5 Memory management

#### Ammo.js objects

The following are created without a matching `Ammo.destroy()`:

- Gravity vector in `setupPhysicsWorld()`.
- Platform transform, origin vector, motion state, collision shape, half-
  extents vector, local inertia vector, construction info and rigid body in
  `newGround.createLevelPhysics()`.
- Player transform, origin vector, quaternion, motion state, collision
  shape, half-extents vector, local inertia vector, construction info and
  rigid body in `newPlayer.createPlayerPhysics()`.
- Origin vector and quaternion created during every `newPlayer.reset()`;
  only the transform itself is destroyed.
- Test helper objects in `tests/game.test.mjs`.

Some of these objects must live for as long as the body is in the physics
world, notably the rigid body, collision shape and motion state. They should
not simply be destroyed immediately. The correct fix is an ownership model:

- Temporary vectors, quaternions, transforms and construction info are
  destroyed after the values have been copied into the body.
- Bodies, shapes and motion states are retained in a runtime record.
- On unload, bodies are removed from the world and then destroyed in a safe
  order.
- Respawn does not allocate new temporary objects, or destroys the ones it
  allocates.

Today, level creation happens once, so most leaks are bounded. Respawn leaks
are repeated. An editor that rebuilds physics on every edit or playtest would
turn this into a serious WebAssembly heap problem.

#### Three.js objects

There is no disposal of geometries, materials or textures. Again, this is
bounded while the level is created once. Level switching and editor preview
require `geometry.dispose()`, `material.dispose()` and texture disposal for
resources that are not shared and cached.

#### Event listeners and intervals

Input listeners are registered once and never removed. The FPS interval is
never cleared. That is acceptable for a single-page game that never tears
down, but an editor mode, title screen or embedded preview should not keep
adding listeners each time it is entered.

### 4.6 Coupling and technical debt

#### Singleton modules with hidden creation order

`newPlayer`, `newGround`, `skybox`, `gameCamera`, `gameState` and
`gameConfig` are effectively singletons. Several assume other singletons have
already been initialised. This makes unit testing and editor preview harder
because there is no way to create an isolated game instance.

#### Player state stored on a mesh

Health and thrust live on `playerGraphics`. Rendering, gameplay state and
physics are therefore tied together. A plain player state object, owned by
the game runtime, would be easier to test and reset.

#### Rules in the main loop

Checkpoint, finish, fall, timer and health-death rules live in
`code.js:renderFrame()`. As tricks, combos, block behaviours and sound are
added, the loop will become a large conditional block unless gameplay events
and rule handlers are separated.

#### Input split across two modules

Movement/start input is in `eventHandlers.js`; debug/camera toggles are in
`keyPresses.js`. Both register keyboard listeners and both need form-control
guards. A single input module with named actions would be easier to extend
with pause, mute, editor shortcuts and gamepad support.

#### CSS split between file and JavaScript

Most layout rules are injected by `cssSetup.js`, while touch controls,
thrust sliders and responsive rules are in `game.css`. The injected rules
depend on finding a stylesheet whose `href` ends with `/css/game.css`. If the
stylesheet fails to load, is renamed, or is served from a different path,
`addRule()` silently does nothing and much of the UI loses its layout.

Moving static layout into `game.css` would be simpler and more robust.
JavaScript should only set dynamic values such as bar widths.

#### Naming

Names such as `newPlayer`, `newGround`, `secondServer` and `code.js` reflect
the prototype's history rather than current responsibilities. Renaming is
low priority and should be done only when touching those modules for another
reason, to avoid churn.

#### Dead or unused code

Examples include:

- `gameCamera.init()` and `movePosVector()` are never called.
- `newGround.getBlocks()` and `getBlockByType()` are never called.
- Backwards-compatible `createGroundGraphics()` and
  `createGroundPhysics()` wrappers are never called.
- `skybox.removeFromScene()` and `setTexturesForLevel()` are never called.
  `setTexturesForLevel()` also creates a new mesh without adding it to a
  scene, so it would not change the visible skybox if called.
- `newPlayer.setHealth()` and `decreaseThrust()` are never called.
- `gameConfig.tile.width`, `tile.length` and `tile.height` are unused; only
  `tile.thickness` is read.
- `gameState.pausePhysics` is read but never set.

Dead code is not harmful by itself, but some of it gives a false impression
that level switching or camera initialisation already works.

### 4.7 Testing and maintainability

The existing tests are useful and fast. They cover:

- Level 1 has one start, checkpoint and finish.
- Several blocks are angled and the special blocks are flat.
- Thrust duration and height are sufficient for consecutive gaps.
- Diagonal movement is normalised.
- Completion score arithmetic.
- Ammo settling, thrust velocity and tipping in a simplified world.

They do not cover:

- DOM creation or HUD updates.
- Keyboard/touch input.
- Three.js rendering.
- The actual `newPlayer.move()` controller.
- Checkpoint, finish, fall or timer rules in `code.js`.
- Level loading/unloading.
- Browser compatibility.
- Cloudflare deployment output.

There is no linting, formatting check, type checking or CI workflow in the
repository. For a project of this size, a full TypeScript conversion is not
necessary. A small amount of structure would help more:

- Run `npm test` in CI on pushes to `development` and pull requests to
  `master`.
- Add a lightweight syntax/lint check.
- Keep pure rules in testable modules, as `playerMovement.js` already does.
- Add browser smoke tests only for the critical path: page loads, start,
  thrust, finish/reset and debug toggle.

### 4.8 Accessibility and user experience

Positive points:

- Touch controls exist.
- The message area can be clicked or tapped to start.
- Buttons have `aria-label` attributes, although the thrust button's label is
  the internal name `up`.
- The viewport meta tag is present.

Gaps:

- The canvas has no text fallback or accessible description.
- The message area is a clickable `div`, not a button.
- Block types are communicated mainly by colour.
- There is no pause, mute, quality or reduced-motion setting.
- There is no visible loading or error message.
- Keyboard focus can become trapped in debug sliders as described above.

These are not blockers for the current game, but a title screen and debug
menu are good opportunities to fix the basics.

## 5. Future development considerations

Most of the proposed features can work entirely client-side. A backend is
not required for block types, tricks, scoring, a title screen, sound, a debug
menu, a level editor, JSON import/export, local saving or sharing a level as
a file or encoded link. A backend becomes relevant only for accounts, a
public level catalogue, moderation, leaderboards that must be trusted, or
synchronising data across devices.

### 5.1 Different block types

Current support is partial. Normal, slippery and bouncy blocks already exist
as friction/restitution variations. `step` and `narrow` are labels. Sticky,
moving and falling blocks need runtime behaviour.

| Block type | Current support | What is needed |
| --- | --- | --- |
| Normal | Yes | Keep as the default static block |
| Slippery | Yes, through low friction | Contact events if sound/score effects are wanted |
| Bouncy | Yes, through restitution | Tune bounce; add contact event for sound/score |
| Sticky | No | Contact detection plus velocity damping, constraint or explicit stuck state |
| Moving | No | Kinematic body, path/animation parameters, transform sync, player carrying |
| Falling away | No | Trigger state, timer, dynamic/kinematic fall, removal and respawn/reset |
| Checkpoint | One only | Multiple checkpoint IDs and activation events |
| Finish | Yes, geometric volume | Decide whether landing/contact is required |

The key change is to stop treating a block definition as only a mesh plus a
static body. Each block needs a runtime record, for example:

```js
{
    id,
    definition,
    mesh,
    body,
    state,
    update(deltaTime, context),
    onPlayerContact(contact, context),
    dispose()
}
```

Not every block needs every hook, but the runtime should support them. A
block-type registry can map a type name to its default appearance, physics
parameters, validation rules and factory function.

Moving blocks should normally be kinematic Ammo bodies with velocity set from
their path, rather than static bodies teleported each frame. Teleporting can
produce unreliable contacts and will not carry the player naturally.

Falling blocks need a state machine of their own: idle, triggered, shaking,
falling, gone and reset. Their reset must be tied to player respawn and level
restart.

Sticky blocks need design care. Options include:

- Very high friction plus strong horizontal damping while in contact.
- A temporary constraint between player and block.
- An explicit stuck state released by thrust or a time limit.

The velocity-overwriting player controller must be part of that design;
otherwise the player will simply drive off at full speed.

### 5.2 Tricks, combos and scoring

The current score is a completion bonus only. Tricks and combos need a
reliable stream of gameplay events and measurements:

- Grounded/airborne transitions.
- Airtime.
- Player orientation and angular velocity.
- Rotations completed around each axis.
- Landing quality: flat, edge, side, upside down.
- Block contacts and block types.
- Thrust use.
- Falls and respawns.
- Time since the last trick or landing.

None of that should be calculated ad hoc in the HUD. A small scoring service
should receive events such as `playerAirborne`, `playerLanded`,
`blockContact`, `checkpointReached` and `levelFinished`, then maintain:

- Current combo multiplier.
- Combo expiry timer.
- Trick points.
- Best combo.
- Total score.
- A short event feed for HUD popups and sound.

The most important prerequisite is trustworthy grounded/contact detection.
Without it, airtime and landing tricks will feel arbitrary.

### 5.3 Airtime and thrust mechanics

Thrust already exists and is adjustable from the debug screen. Airtime does
not exist as a measured mechanic.

Useful next steps are:

- Track airborne start/end from contact state.
- Record maximum height and horizontal distance during a jump/thrust.
- Decide whether thrust refills only on landing, continuously, from pickups,
  or from successful tricks.
- Add visual/audio feedback for thrust start, empty thrust and refill.
- Consider thrust direction based on slab orientation. At present thrust is
  always world-up, even if the slab is tipped or upside down. That is simpler
  and probably friendlier, but it is a design choice worth making explicit.

The debug sliders are a good tuning tool. Their values should eventually be
part of a settings object with defaults and reset, rather than direct writes
into a global config object.

### 5.4 Title screen

A title screen is straightforward in the DOM and does not need a backend. It
does need an explicit application state, for example:

```text
loading → title → playing → paused → levelComplete / gameOver
                     ↘ editor
```

At present the pre-game message area is close to a title/instructions screen,
but physics runs behind it and the level is already created. A proper title
screen should decide:

- Whether the 3D scene is visible behind it.
- Whether physics is paused.
- How level selection works.
- Where settings, mute and debug options live.
- How keyboard, touch and gamepad focus work.

This is a good early feature because it forces the state model to become
explicit without requiring major gameplay changes.

### 5.5 Sound effects and music

Sound can be entirely client-side using the Web Audio API or HTML audio
elements. A small audio service should own:

- Audio context creation after a user gesture.
- Master/music/effects gain.
- Mute and volume settings, persisted in `localStorage`.
- Preloading and decoding short effects.
- Throttling repeated contact sounds.
- Music start/stop tied to game state.

Sound depends on gameplay events. Without contact begin/end events, effects
for landing, bouncing, checkpoint and falling would have to be inferred from
impulse thresholds and position checks, which will produce false triggers.

No audio assets or audio code exist in the repository yet. Licensing and file
size should be considered before adding music.

### 5.6 Debug menu

A debug menu already exists in basic form. It shows state and allows thrust
tuning. It should be extended rather than replaced.

Useful additions, in rough order:

- Pause/resume and single-step physics.
- Restart, respawn and teleport to checkpoint/finish.
- Invulnerability and infinite thrust toggles.
- Player velocity and angular velocity.
- Grounded/contact block display.
- Physics wireframe or contact points.
- Camera mode and free-camera toggle.
- Level reload from current definition.
- FPS minimum/average/maximum corrected and throttled.
- Reset tuning values to defaults.

The debug UI should not update every value every frame while hidden. It also
needs focus management so sliders do not trap gameplay keys.

### 5.7 Level editor

The editor is the largest proposed feature. The current level data is a good
starting point, but the runtime is not editor-ready.

An editor needs:

1. A versioned level schema.
2. Validation with useful error messages.
3. Repeatable level load/unload/dispose.
4. Stable block IDs.
5. Selection and highlighting.
6. Move/rotate/scale controls or numeric property editing.
7. Add, duplicate and delete block operations.
8. Undo/redo.
9. Editor camera controls.
10. Playtest mode that uses the same runtime as the game.
11. Save/load through JSON files and `localStorage`.
12. Protection against invalid values such as zero size, missing spawn,
    missing finish or unknown block types.

The editor should edit the same plain-data level definition that the game
loads. It should not maintain a separate internal format that later has to be
converted.

A sensible first editor is deliberately small:

- Top-down or orbit view.
- Click to select a block.
- Numeric fields for position, size, top height, rotation and type.
- Add/duplicate/delete.
- Playtest button.
- Export/import JSON.

Drag handles, snapping, multi-select and fancy gizmos can come later.

### 5.8 JSON level saving and loading

JSON is a natural fit because level 1 is already plain data. A future format
might look like:

```json
{
  "formatVersion": 1,
  "name": "First Steps",
  "timeLimitSeconds": 75,
  "environment": "arid",
  "spawn": {"x": 0, "y": 2, "z": 0},
  "blocks": [
    {
      "id": "start",
      "type": "start",
      "position": {"x": 0, "z": 0},
      "size": {"width": 9, "depth": 9, "thickness": 2},
      "top": 0,
      "rotation": {"x": 0, "y": 0, "z": 0}
    }
  ]
}
```

That example is illustrative, not a recommendation to change the current
field names immediately. The important points are:

- Include `formatVersion` from the first saved format.
- Validate before creating physics bodies.
- Cap block count and numeric ranges for imported files.
- Treat level names and descriptions as untrusted text; do not inject them
  with `innerHTML`.
- Provide migration functions when the format changes.
- Keep built-in levels in the same format as user levels where practical.

Saving can be client-side through:

- File download/upload.
- `localStorage` for recent or autosaved levels.
- IndexedDB if many or large levels need to be stored.

### 5.9 Sharing levels

Sharing does not initially require a backend. Options include:

- Downloading and sending a JSON file.
- Copying JSON to the clipboard.
- Encoding a compressed level into a URL fragment, for example
  `#level=...`, so the level data is not sent to the server as part of the
  request path.
- Generating a QR code for a share link, if levels remain small.

URL sharing needs size limits and validation. A large editor level may exceed
practical URL length. A backend or object storage becomes useful only when
short links, public browsing, accounts, ratings, moderation or trusted
leaderboards are required.

Imported levels must be treated as untrusted input even when they come from a
friend. Validation should reject unknown types, non-finite numbers, extreme
sizes, excessive block counts and missing spawn/finish blocks.

## 6. Recommended development roadmap

The original sequence is broadly sensible:

1. Understand and document.
2. Tidy foundations and fix important bugs.
3. Introduce data-driven levels.
4. Build the editor.
5. Add gameplay features incrementally.

The adjustment is that step 3 is already partly done, and step 4 needs more
than data definitions. The game must be able to **load, unload and reload**
those definitions safely. I would therefore use the following sequence.

### Phase 0: Record the current baseline

Goal: make future changes reviewable.

- Keep this review in `docs/`.
- Document the Cloudflare Pages settings and branch workflow in the README.
- Record the exact Three.js and Ammo.js versions/provenance.
- Add CI to run `npm test` on `development` pushes and pull requests.
- Decide whether Express stays as a local tool or is replaced.

This phase should not change gameplay.

### Phase 1: Small correctness and robustness fixes

Goal: remove known defects without redesigning the game.

- Fix FPS minimum initialisation.
- Stop updating debug DOM while hidden; throttle HUD/debug writes.
- Add loading and error states for Ammo/WebGL failure.
- Guard debug toggling before player creation.
- Fix debug-slider keyboard focus.
- Either enable shadows properly or remove dead shadow flags.
- Support multiple checkpoints.
- Decide and document finish-volume rules.
- Replace duplicate debug table IDs with a class.
- Make health/thrust bars use configured maxima.
- Remove tracked `.DS_Store` files and stale documentation.
- Update or remove the Express dependency tree.

Each item is small enough to review independently.

### Phase 2: Explicit game state and input actions

Goal: make title, pause, editor and playtest states possible.

- Replace loose booleans with an explicit state value or small state machine.
- Centralise keyboard/touch actions: move, thrust, start, restart, pause,
  debug, camera, mute.
- Pause physics in title/pause/editor states unless a deliberate background
  simulation is wanted.
- Add a simple title screen using the existing message-area concept.
- Persist settings such as mute and debug tuning defaults in `localStorage`.

### Phase 3: Versioned level format and validation

Goal: make level data a real interface.

- Define level format version 1.
- Add stable block IDs.
- Move environment selection into the level definition.
- Validate spawn, finish, block types, sizes, rotations and numeric ranges.
- Make unknown levels/types fail visibly during development.
- Convert level 1 to the format without changing its layout.
- Add tests for valid and invalid level definitions.

### Phase 4: Repeatable level runtime

Goal: load, unload and reload levels safely.

- Create a level runtime object that owns meshes, bodies, shapes, motion
  states and block records.
- Implement disposal for Three.js and Ammo.js resources.
- Register dynamic/kinematic blocks for transform synchronisation.
- Make player reset independent of level creation.
- Prove the lifecycle with a test or debug action that loads level 1,
  unloads it and loads it again without duplicating bodies or meshes.

This phase is the gate for the editor. Skipping it would make the editor
fight the runtime.

### Phase 5: Contact and gameplay events

Goal: give scoring, sound and block behaviour a common foundation.

- Identify contact bodies and block IDs.
- Track contact begin/end.
- Derive grounded state from contact normals.
- Emit events for landing, airborne, checkpoint, finish, fall and block
  contact.
- Move checkpoint/finish/fall rules out of the render loop into rule
  handlers.
- Add airtime and landing-quality measurement.

### Phase 6: Block behaviour registry

Goal: add block types without growing conditionals in the main loop.

- Introduce a registry for block defaults, validation and factories.
- Reimplement normal, slippery, bouncy, checkpoint and finish through it.
- Add sticky behaviour.
- Add moving blocks as kinematic bodies with path parameters.
- Add falling blocks with trigger/reset state.
- Add editor-facing parameter definitions for each type.

### Phase 7: Minimal level editor

Goal: create and playtest levels using the same format as the game.

- Editor state and orbit camera.
- Block selection and property panel.
- Add, duplicate and delete.
- Undo/redo.
- Playtest using the normal level runtime.
- Autosave to `localStorage`.
- JSON export/import with validation.

Start with numeric editing. Add drag handles and snapping after the data and
playtest loop are reliable.

### Phase 8: Scoring, tricks, sound and polish

Goal: build game feel on top of events.

- Trick detection from orientation, angular velocity and airtime.
- Combo multiplier and expiry.
- Live score and score popups.
- Sound effects for thrust, contact, bounce, checkpoint, fall and finish.
- Music with mute/volume controls.
- Camera improvements and optional quality settings.
- Accessibility improvements for menus and controls.

Some sound and title-screen work can happen earlier, but trick scoring should
wait for reliable contact/airtime events.

### Phase 9: Sharing

Goal: let players exchange levels without premature backend work.

- Share by JSON file and clipboard.
- Add compressed URL-fragment sharing with size limits.
- Show validation errors for imported levels.
- Consider a backend only for a public catalogue, accounts, moderation or
  trusted leaderboards.

### What not to do first

- Do not start with a full rewrite. The current game is small and playable;
  a rewrite would risk losing its feel.
- Do not upgrade Three.js and build the editor in the same change. The
  deprecated APIs make the upgrade a separate project.
- Do not add a backend for saving or sharing until client-side JSON proves
  insufficient.
- Do not add many block types before the block lifecycle exists. Each new
  type would otherwise add another special case to `code.js` and
  `newGround.js`.

## 7. Prioritised recommendations

### Priority 1: Do before major features

1. **Make level load/unload repeatable.** This blocks multiple levels, editor
   playtesting and JSON loading.
2. **Define and validate a versioned level format.** User-created data must
   not fail silently.
3. **Add contact identity and grounded detection.** Tricks, sticky/moving/
   falling blocks, sound and scoring all depend on it.
4. **Introduce explicit game states.** Title, pause, editor and playtest
   modes need more than boolean flags.
5. **Fix Ammo ownership and disposal.** Editor rebuilds will otherwise leak
   WebAssembly heap objects.

### Priority 2: Small fixes with clear value

6. Fix FPS minimum, debug focus, early `F` handling and hidden debug updates.
7. Add loading/error UI.
8. Support multiple checkpoints and clarify finish detection.
9. Update or remove Express and its old lockfile tree.
10. Document Cloudflare deployment settings and library provenance.
11. Add CI for tests.

### Priority 3: Maintainability

12. Move static CSS from `cssSetup.js` into `game.css`.
13. Centralise input actions.
14. Move player health/thrust out of the Three.js mesh.
15. Remove dead code and stale files.
16. Cache DOM elements and avoid per-frame allocations.
17. Compress or remove unused environment assets.

### Priority 4: Larger upgrades

18. Replace deprecated Three.js APIs and consider a Three.js upgrade as its
    own tested change.
19. Consider ES module builds of Three.js/Ammo.js or a bundler only when the
    benefits outweigh the current no-build simplicity.
20. Add browser smoke tests and performance budgets for mobile devices.

## Appendix A: File-by-file notes

### `public/index.html`

Minimal and clear. It loads Three.js, Ammo.js and the game module. It has no
loading fallback, no explicit favicon link and no `<noscript>` message. The
stylesheet path is absolute (`/css/game.css`) while script paths are relative
(`./js/...`). That works at the root of a Pages domain but is inconsistent if
the game is ever served from a subpath.

### `public/js/code.js`

The main coordinator and the largest concentration of rules. It is readable,
but it owns too much: DOM setup, renderer setup, physics setup, timer,
checkpoint/finish/fall rules, collision scanning and presentation updates.
Future work should extract state transitions and gameplay rules while keeping
`code.js` as the composition root.

### `public/js/levels.js`

A good plain-data start. It needs versioning, IDs, validation and environment
data before it becomes a save format. Silent fallback to level 1 should be
removed for invalid input.

### `public/js/newGround.js`

Responsible for block appearance, static physics and geometric block queries.
It has no unload/dispose path and no per-block runtime behaviour. The block
style table is the seed of a future block registry.

### `public/js/newPlayer.js`

Owns player rendering, physics, movement, health, thrust and debug axes.
Health/thrust should move out of the mesh. Debug axes use deprecated
`THREE.Geometry`. Movement is responsive but velocity-overwriting.

### `public/js/eventHandlers.js` and `public/js/keyPresses.js`

Input works for keyboard and touch, but is split across two modules. Named
actions and one registration point would make pause, mute, editor shortcuts
and gamepad support easier.

### `public/js/htmlSetup.js`, `public/js/cssSetup.js`, `public/js/hud.js`, `public/js/debug.js`

The UI is functional and the debug thrust sliders are useful. The main issues
are generated DOM addressed by IDs, CSS split between file and JavaScript,
duplicate IDs, hard-coded level text and excessive per-frame DOM writes.

### `public/js/skybox.js` and `public/js/environmentMap.js`

Both load the same environment images in different forms. `skybox.js`
creates objects at import time and uses deprecated APIs. A single environment
service should own loading, caching, disposal and level changes.

### `public/js/gameState.js` and `public/js/gameConfig.js`

Simple mutable singletons. Convenient now; risky as more modes and settings
are added. State transitions and configuration defaults should become
explicit.

### `server.js` and `localServer.js`

Near-duplicates. Express is not needed in production and the locked
dependency tree is old. One small local static server, or an updated Express
setup, would be enough.

### `tests/game.test.mjs`

Fast and useful, but narrow. It tests pure helpers and a simplified Ammo
world, not the browser game. More rule logic should be extracted into pure or
easily testable modules.

## Appendix B: Suggested first three development tasks

If work starts immediately after this review, these three tasks give the best
foundation for the least risk:

1. **Correctness pass**
   - Fix FPS minimum.
   - Guard early debug toggle.
   - Fix slider focus.
   - Stop hidden debug updates.
   - Add loading/error message.
   - Support multiple checkpoints.

2. **Level format and validation**
   - Add `formatVersion`, block IDs and environment to the level definition.
   - Validate level data and add tests.
   - Keep level 1 visually and physically unchanged.

3. **Level lifecycle**
   - Implement load/unload/reload with Three.js and Ammo disposal.
   - Add a debug action or test that reloads level 1 repeatedly.
   - Only then start the editor.

That sequence preserves the playable game while removing the main obstacles
to the editor and future block types.
