////////////////////
// Main Execution //
////////////////////

import { htmlSetup } from './htmlSetup.js';
import { cssSetup } from './cssSetup.js';
import { keyPresses } from './keyPresses.js';
import { gameConfig } from './gameConfig.js';
import { levels } from './levels.js';
import { skybox } from './skybox.js';
import { newGround } from './newGround.js';
import { gameState } from './gameState.js';
import { debug } from './debug.js';
import { gameCamera } from './gameCamera.js';
import { hud } from './hud.js';
import { newPlayer } from './newPlayer.js';
import { eventHandlers } from './eventHandlers.js';
import { scoreForCompletion } from './playerMovement.js';
import {
    hideLoadingScreenWhenReady,
    showLoadingError
} from './loadingScreen.js';

// Set up page
htmlSetup.addHtml();
cssSetup.addCss();

// Keyboard and game input are registered after the loading screen is
// revealed, so input during the splash cannot start the game unseen.

// SET UP SCENE, RENDERER, CLOCK AND PHYSICS

let clock = new THREE.Clock();
let scene = new THREE.Scene();

scene.add(new THREE.HemisphereLight(0xffffff, 0x334455, 0.95));
let sunlight = new THREE.DirectionalLight(0xffffff, 0.75);
sunlight.position.set(20, 40, 15);
scene.add(sunlight);

let renderer = new THREE.WebGLRenderer({antialias:true});
document.getElementById('gameArea').appendChild(renderer.domElement);

function resizeRenderer() {

    const gameArea = document.getElementById('gameArea');
    const width = gameArea.clientWidth || gameConfig.window.width;
    const height = gameArea.clientHeight || gameConfig.window.height;
    renderer.setSize(width, height, false);
    gameCamera.resize(width, height);

}

window.addEventListener('resize', resizeRenderer);
resizeRenderer();

// Physics
let physicsWorld;
let rigidBodies = [];
let tmpTrans = null;
let collisionConfiguration;
let dispatcher;
let overlappingPairCache;
let solver;
let displayedMessageState = null;
let respawnPosition = null;

function currentLevel() {

    return levels.getLevel(gameState.level);

}

function resetLevel(startImmediately) {

    const level = currentLevel();
    respawnPosition = Object.assign({}, level.spawn);

    gameState.preGame = !startImmediately;
    gameState.gameRunning = startImmediately;
    gameState.levelComplete = false;
    gameState.gameOver = false;
    gameState.score = 0;
    gameState.falls = 0;
    gameState.levelElapsedSeconds = 0;
    gameState.timeRemainingSeconds = level.timeLimitSeconds;
    gameState.completionTimeSeconds = 0;
    gameState.checkpointReached = false;
    gameState.resetGraceSeconds = 0.3;
    gameState.collisionImpulse = 0;
    gameState.collisionImpulseMax = 0;
    displayedMessageState = null;

    newPlayer.reset(level.spawn, true);
    gameCamera.follow(newPlayer.getPosVector(), 0, true);
    clock.getDelta();

}

function respawnPlayer() {

    gameState.resetGraceSeconds = 0.3;
    newPlayer.reset(respawnPosition, true);
    gameCamera.follow(newPlayer.getPosVector(), 0, true);

}

function finishLevel() {

    gameState.completionTimeSeconds = gameState.levelElapsedSeconds;
    gameState.score = scoreForCompletion(
        gameState.timeRemainingSeconds,
        gameState.falls
    );
    gameState.levelComplete = true;
    gameState.gameRunning = false;
    newPlayer.stop();

}

function timeOut() {

    gameState.timeRemainingSeconds = 0;
    gameState.gameOver = true;
    gameState.gameRunning = false;
    newPlayer.stop();

}

function updateMessageArea() {

    let messageState = null;

    if (gameState.preGame) {
        messageState = 'preGame';
    } else if (gameState.levelComplete) {
        messageState = 'levelComplete';
    } else if (gameState.gameOver) {
        messageState = 'gameOver';
    }

    const messageArea = document.getElementById('messageArea');
    messageArea.hidden = messageState === null;

    if (messageState && messageState !== displayedMessageState) {
        htmlSetup.populatePlayerArea(messageState);
        displayedMessageState = messageState;
    }

    if (!messageState) {
        displayedMessageState = null;
    }

}

// Start
let start = function () {

    tmpTrans = new Ammo.btTransform();

    gameState.initFpsHistory();
    window.setInterval( () => gameState.writeFpsHistory(), 1000);

    setupPhysicsWorld();

    skybox.addToScene(scene);

    newGround.createLevelGraphics();
    newGround.addToScene(scene);
    newGround.createLevelPhysics();
    newGround.addToPhysics(physicsWorld);

    newPlayer.createPlayerGraphics();
    newPlayer.createDebugAxes();
    newPlayer.createPlayerPhysics();
    newPlayer.addToPhysics(physicsWorld);
    newPlayer.addToRigidBodies(rigidBodies);
    newPlayer.addToScene(scene);

    resetLevel(false);

    renderFrame();

}

// Ammo.js initialisation. The game is ready only after Ammo has loaded,
// start() has created the physics world, level and player, reset the game
// to its pre-game state and rendered the first frame. The loading screen
// independently enforces its four-second minimum display time.
function initialiseGame() {

    // Wrap Ammo in a native promise. Ammo's Emscripten module is itself
    // thenable and Ammo().then(...) returns that module, so passing it to
    // Promise.all or awaiting it can prevent the promise from settling.
    return new Promise((resolve, reject) => {
        try {
            Ammo().then(() => {
                try {
                    start();
                    resolve();
                } catch (error) {
                    reject(error);
                }
            });
        } catch (error) {
            reject(error);
        }
    });

}

hideLoadingScreenWhenReady(initialiseGame())
    .then(() => {
        startRenderLoop();
        keyPresses.process();
        eventHandlers.setup();
    })
    .catch(showLoadingError);

// The first frame is rendered during initialisation to prove the game is
// ready, but the continuous render loop and input registration wait until
// the loading screen has been revealed.
let renderLoopStarted = false;

function startRenderLoop() {

    if (renderLoopStarted) {
        return;
    }

    renderLoopStarted = true;
    clock.getDelta();
    requestAnimationFrame(renderFrame);

}

// Render Frame
let renderFrame = function () {

    gameState.frame++;

    // Clamp long frames, such as returning from another browser tab, so
    // physics and the timer do not jump forwards all at once.
    let deltaTime = Math.min(clock.getDelta(), 0.05);
    gameState.gameTimeDelta = deltaTime;
    gameState.gameTime += deltaTime;

    if (deltaTime > 0) {
        gameState.fps = 1 / deltaTime;
    }

    if (gameState.frame > 100) {
        if (gameState.fps > gameState.fpsMax) {gameState.fpsMax = gameState.fps;}
        if (gameState.fps < gameState.fpsMin) {gameState.fpsMin = gameState.fps;}
    }

    if (gameState.startRequested) {
        gameState.startRequested = false;
        resetLevel(true);
        deltaTime = 0;
    }

    if (gameState.gameRunning) {

        const level = currentLevel();
        gameState.levelElapsedSeconds += deltaTime;
        gameState.timeRemainingSeconds =
            level.timeLimitSeconds - gameState.levelElapsedSeconds;
        gameState.resetGraceSeconds = Math.max(
            0,
            gameState.resetGraceSeconds - deltaTime
        );

        newPlayer.move(deltaTime);
        newPlayer.regenHealth(deltaTime);
        newPlayer.regenThrust(deltaTime);

        if (gameState.timeRemainingSeconds <= 0) {
            timeOut();
        }

    }

    if (!gameState.pausePhysics) {
        updatePhysics(deltaTime);
        detectCollisions(deltaTime);
    }

    // Ammo's motion state can report the pre-reset position for a frame.
    // Ignore finish/fall checks briefly after a reset so restarting from
    // the finish block does not immediately complete the new attempt.
    if (gameState.gameRunning && gameState.resetGraceSeconds <= 0) {

        const playerPosition = newPlayer.getPosVector();
        const currentBlock = newGround.getBlockAtPosition(playerPosition);

        if (
            currentBlock &&
            currentBlock.type === 'checkpoint' &&
            newPlayer.isGrounded() &&
            !gameState.checkpointReached
        ) {
            gameState.checkpointReached = true;
            respawnPosition = {
                x: currentBlock.x,
                y: currentBlock.top + 2,
                z: currentBlock.z,
            };
        }

        if (currentBlock && currentBlock.type === 'finish') {
            finishLevel();
        } else if (
            playerPosition.y < gameConfig.player.movement.fallY ||
            newPlayer.getHealth() <= 0
        ) {
            gameState.falls++;
            gameState.levelElapsedSeconds +=
                gameConfig.player.movement.fallTimePenaltySeconds;
            gameState.timeRemainingSeconds =
                currentLevel().timeLimitSeconds - gameState.levelElapsedSeconds;

            if (gameState.timeRemainingSeconds <= 0) {
                timeOut();
            } else {
                respawnPlayer();
            }
        }

    }

    if (gameState.objectFocus) {
        gameCamera.follow(newPlayer.getPosVector(), deltaTime, false);
    } else {
        gameCamera.setLookAtVector(newPlayer.getPosVector());
    }

    updateMessageArea();
    gameCamera.render(renderer, scene);
    debug.write();
    hud.write();

    if (renderLoopStarted) {
        requestAnimationFrame(renderFrame);
    }

};

function setupPhysicsWorld() {

    collisionConfiguration = new Ammo.btDefaultCollisionConfiguration();
    dispatcher = new Ammo.btCollisionDispatcher(collisionConfiguration);
    overlappingPairCache = new Ammo.btDbvtBroadphase();
    solver = new Ammo.btSequentialImpulseConstraintSolver();

    physicsWorld = new Ammo.btDiscreteDynamicsWorld(
        dispatcher,
        overlappingPairCache,
        solver,
        collisionConfiguration
    );
    physicsWorld.setGravity(new Ammo.btVector3(0, gameConfig.physics.gravity, 0));

};

function updatePhysics(deltaTime){

    physicsWorld.stepSimulation(deltaTime, 10);

    for ( let i = 0; i < rigidBodies.length; i++ ) {

        let objThree = rigidBodies[i];
        let objAmmo = objThree.userData.physicsBody;
        let ms = objAmmo.getMotionState();

        if ( ms ) {

            ms.getWorldTransform( tmpTrans );
            let p = tmpTrans.getOrigin();
            let q = tmpTrans.getRotation();
            objThree.position.set( p.x(), p.y(), p.z() );
            objThree.quaternion.set( q.x(), q.y(), q.z(), q.w() );

        }
    }

};

function detectCollisions(deltaTime) {

    gameState.collisionImpulse = 0;

    for (let i = 0; i < dispatcher.getNumManifolds(); i++) {

        const manifold = dispatcher.getManifoldByIndexInternal(i);

        for (let j = 0; j < manifold.getNumContacts(); j++) {

            const point = manifold.getContactPoint(j);
            const impulse = point.getAppliedImpulse();
            gameState.collisionImpulse = Math.max(
                gameState.collisionImpulse,
                impulse
            );

            if (impulse > gameState.collisionImpulseMax) {
                gameState.collisionImpulseMax = impulse;
            }

            if (gameState.gameRunning && impulse > 250) {
                newPlayer.decreaseHealth(
                    gameConfig.player.health.collisionHealthLoss * deltaTime
                );
            }

        }
    }

};
