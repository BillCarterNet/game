////////////////////
// Main Execution //
////////////////////

import { htmlSetup } from './htmlSetup.js?v=20270102-1730';
import { cssSetup } from './cssSetup.js?v=20270102-1730';
import { keyPresses } from './keyPresses.js?v=20270102-1730';
import { gameConfig } from './gameConfig.js?v=20270102-1730';
import { levels } from './levels.js?v=20270102-1730';
import { skybox } from './skybox.js?v=20270102-1730';
import { newGround } from './newGround.js?v=20270102-1730';
import { gameState } from './gameState.js?v=20270102-1730';
import { debug } from './debug.js?v=20270102-1730';
import { gameCamera, camera } from './gameCamera.js?v=20270102-1730';
import { hud } from './hud.js?v=20270102-1730';
import { t } from './strings.js?v=20270102-1730';
import { newPlayer } from './newPlayer.js?v=20270102-1730';
import { eventHandlers } from './eventHandlers.js?v=20270102-1730';
import { createGameplayEventTracker } from './gameplayEvents.js?v=20270102-1730';
import { createScoringState } from './scoring.js?v=20270102-1730';
import { createRotationTracker } from './rotation.js?v=20270102-1730';
import {
    createNotificationPool,
    layoutNotifications
} from './notifications.js?v=20270102-1730';
import { createAwardTracker } from './awards.js?v=20270102-1730';
import { createCheckpointTracker } from './checkpoints.js?v=20270102-1730';
import { createRecordStore, validateLevel } from './records.js?v=20270102-1730';
import { disposeEnvironmentMap, whenEnvironmentReady } from './environmentMap.js?v=20270102-1730';
import { frontend } from './frontend.js?v=20270102-1730';
import { isFrontendScreen, transition } from './frontendState.js?v=20270102-1730';
import { createProgressionStore, nextLevelId, unlockRequirement } from './progression.js?v=20270102-1730';
import { createAchievementStore } from './achievements.js?v=20270102-1730';
import {
    hideLoadingScreenWhenReady,
    showLoadingError
} from './loadingScreen.js?v=20270102-1730';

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
// Real shadows (Bill, 29 Dec 2026 — judging height and whether the
// slab is over a platform, e.g. T2's goal). Blocks already cast and
// receive; the shadow camera follows the player (see renderFrame)
// so the map stays crisp anywhere in a level instead of covering
// the whole level at low resolution.
sunlight.castShadow = true;
sunlight.shadow.mapSize.set(2048, 2048);
sunlight.shadow.camera.left = -30;
sunlight.shadow.camera.right = 30;
sunlight.shadow.camera.top = 30;
sunlight.shadow.camera.bottom = -30;
sunlight.shadow.camera.near = 5;
sunlight.shadow.camera.far = 110;
sunlight.shadow.bias = -0.001;
sunlight.shadow.normalBias = 0.05;
scene.add(sunlight);
scene.add(sunlight.target);

// Objective arrow (Bill, 1 Jan 2027): one bold red 3D arrow
// floating above the block, always pointing at the next objective
// (first unvisited checkpoint, else the goal). Tutorials only for
// now — E levels are read by eye. Built from boxes/cone to match
// the blocky look; points along +Z for lookAt.
const objectiveArrow = new THREE.Group();
{
    const material = new THREE.MeshPhongMaterial({
        color: 0xe02020, emissive: 0x8f0000, emissiveIntensity: 0.55,
        shininess: 60,
    });
    const shaft = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.55, 2.2), material);
    shaft.position.z = -0.4;
    const head = new THREE.Mesh(
        new THREE.ConeGeometry(1.05, 1.7, 4), material);
    head.rotation.x = Math.PI / 2;
    head.rotation.y = Math.PI / 4;
    head.position.z = 1.55;
    objectiveArrow.add(shaft);
    objectiveArrow.add(head);
    objectiveArrow.visible = false;
    scene.add(objectiveArrow);
}

function updateObjectiveArrow() {

    const level = currentLevel();
    const show = Boolean(level && level.category === 'tutorial' &&
        gameState.gameRunning && !gameState.levelComplete &&
        !gameState.gameOver);
    objectiveArrow.visible = show;
    if (!show) return;
    const missingId = checkpoints.getState().missingIds[0];
    const target = (missingId ?
        level.blocks.find((block) => block.id === missingId) :
        level.blocks.find((block) => block.type === 'finish'));
    if (!target) {
        objectiveArrow.visible = false;
        return;
    }
    const player = newPlayer.getPosVector();
    const now = performance.now() / 1000;
    // Same place on every tutorial (Bill, 1 Jan 2027): right of
    // and above the block. A perpendicular offset put it in a
    // different spot on T5, where the objective is to the right.
    objectiveArrow.position.set(
        player.x + 3.8,
        player.y + 5.0 + Math.sin(now * 2.4) * 0.35,
        player.z);
    // True 3D pointing at the objective. Camera-plane orientation
    // was tried 1 Jan 2027 and felt wrong (forward read as
    // straight up); Bill preferred the mid-development version.
    objectiveArrow.lookAt(target.x, target.top + 1, target.z);
    const pulse = 1 + Math.sin(now * 4.8) * 0.08;
    objectiveArrow.scale.set(pulse, pulse, pulse);

}

let renderer = new THREE.WebGLRenderer({antialias:true});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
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
let physicsTickCallback;
let rigidBodies = [];
let tmpTrans = null;
let collisionConfiguration;
let dispatcher;
let overlappingPairCache;
let solver;
let displayedMessageState = null;
let respawnPosition = null;
let preStepPlayerState = null;

let scoring = createScoringState(gameConfig.scoring);
// Per-level fall penalty, reapplied every frame alongside the global
// scoring config so live debug tuning cannot overwrite it (tutorials
// declare zero percent and zero minimum).
let levelFallPenalty = {percent: null, minimum: null};
const recordStore = createRecordStore(window.localStorage);
const progressionStore = createProgressionStore(
    window.localStorage, levels.listLevels());
progressionStore.seedFromRecords((level) =>
    recordStore.loadAnyVersion(level.number, level.version));
if (levels.getLevelById(progressionStore.getState().selectedLevelId)) {
    gameState.selectedLevelId = progressionStore.getState().selectedLevelId;
}
const achievementStore = createAchievementStore(window.localStorage);
// Speed preservation setting (Options toggle, Bill 2 Jan 2027):
// persisted per browser, applied over the config default.
const SETTINGS_KEY = 'block.settings.v1';
function loadSettings() {
    try {
        return JSON.parse(window.localStorage.getItem(SETTINGS_KEY)) || {};
    } catch (error) {
        return {};
    }
}
if (typeof loadSettings().speedPreservation === 'boolean') {
    gameConfig.player.movement.overspeedPreservation =
        loadSettings().speedPreservation;
}
achievementStore.evaluate({
    catalogue: levels.listLevels(),
    completedLevelIds: progressionStore.getState().completedLevelIds,
});
// Camera always follows the player (toggle removed, Bill,
// 1 Jan 2027); gameState.objectFocus defaults true.

const rotation = createRotationTracker(gameConfig.rotation);
const notifications = createNotificationPool(gameConfig.notifications);
const awards = createAwardTracker(gameConfig.awards);
let checkpoints = null;
const notificationElements = [];
let lastScoringOutcome = null;
let comboFinishedDisplay = null;

const gameplayEvents = createGameplayEventTracker({
    maxRecentEvents: gameConfig.gameplayEvents.maxRecentEvents,
    impactMinImpulse: gameConfig.gameplayEvents.impactMinImpulse,
    clearDominance: gameConfig.gameplayEvents.faceClearDominance,
});

function addPendingRotationsToCombo(reason) {

    const result = rotation.consume(reason);
    if (!result) {
        return null;
    }
    scoring.addEvent({
        type: 'rotationSequence',
        basePoints: result.basePoints,
        timeSeconds: gameState.levelElapsedSeconds,
        varietyKey: 'rotationSequence',
        count: result.count,
    });
    gameplayEvents.emit('rotationSequenceScored', {
        count: result.count,
        basePoints: result.basePoints,
        reason,
    }, eventContext());
    return result;

}

gameplayEvents.subscribe((event) => {
    if (!gameState.gameRunning) {
        return;
    }
    if (event.type === 'blockFaceContact') {
        const award = awards.recordFaceContact(event);
        if (award) {
            scoring.addEvent({
                type: 'faceContact',
                basePoints: award.basePoints,
                timeSeconds: gameState.levelElapsedSeconds,
                blockId: award.blockId,
                face: award.face,
                varietyKey: `face:${award.blockId}:${award.face}`,
            });
            notify(
                t('notifications.faceTouch', {category: t(`notifications.face${award.category[0].toUpperCase()}${award.category.slice(1)}`), count: award.facesOnBlock}),
                'trick',
                award.basePoints,
                `face:${award.blockId}:${award.face}`, 'faceTouch'
            );
            if (award.completedAllSix) {
                notify(t('notifications.allSixFaces'), 'banked', null,
                    `allSix:${award.blockId}`, 'allSixFaces');
            }
        }
    } else if (event.type === 'impact') {
        const award = awards.impactAward(event);
        if (award && award.basePoints > 0) {
            scoring.addEvent({
                type: 'impact',
                basePoints: award.basePoints,
                timeSeconds: gameState.levelElapsedSeconds,
                blockId: award.blockId,
                face: award.face,
                varietyKey: 'impact',
            });
            notify(t('notifications.impact'), 'trick', award.basePoints,
                `impact:${event.sequence}`, 'impact');
        }
    } else if (event.type === 'rotationSequenceScored') {
        notify(t('notifications.rotations', {count: event.count}), 'trick', event.basePoints,
            `rotation:${event.sequence}`, 'rotations');
    } else if (event.type === 'topSurfaceContact') {
        addPendingRotationsToCombo('topSurfaceContact');
    } else if (
        event.type === 'checkpointCrossed' &&
        event.checkpointKind === 'ordinary'
    ) {
        addPendingRotationsToCombo('ordinaryCheckpoint');
    } else if (event.type === 'fellOutOfWorld') {
        rotation.discard();
    }
});

// Screen-space bounding box of the slab, from its eight projected
// corners. HUD elements around the player position against this, not
// just the centre, so nothing draws over the block even when it is
// diagonal/tumbling (Bill, 30 Dec 2026).
function playerScreenBounds(width, height) {

    const centre = newPlayer.getPosVector();
    const quaternion = newPlayer.getRotQuaternion();
    const half = {
        x: gameConfig.player.dimensions.width / 2,
        y: gameConfig.player.dimensions.height / 2,
        z: gameConfig.player.dimensions.length / 2,
    };
    let left = Infinity, right = -Infinity;
    let top = Infinity, bottom = -Infinity;
    for (const sx of [-1, 1]) {
        for (const sy of [-1, 1]) {
            for (const sz of [-1, 1]) {
                const corner = new THREE.Vector3(
                    sx * half.x, sy * half.y, sz * half.z
                ).applyQuaternion(quaternion).add(centre);
                const projected = gameCamera.projectToScreen(
                    corner, width, height);
                left = Math.min(left, projected.x);
                right = Math.max(right, projected.x);
                top = Math.min(top, projected.y);
                bottom = Math.max(bottom, projected.y);
            }
        }
    }
    return {left, right, top, bottom};

}

function playerScreenPosition() {

    const gameArea = document.getElementById('gameArea');
    const width = gameArea.clientWidth || gameConfig.window.width;
    const height = gameArea.clientHeight || gameConfig.window.height;
    const projected = gameCamera.projectToScreen(
        newPlayer.getPosVector(), width, height
    );
    const bounds = playerScreenBounds(width, height);
    return {
        x: Math.min(0.92, Math.max(0.08, projected.normalizedX)),
        // Notifications start underneath the player, below the thrust
        // cluster and clear of the slab itself even when diagonal,
        // and drop away below it.
        y: Math.min(0.9, Math.max(0.15,
            projected.normalizedY + 0.135,
            (bounds.bottom + 62) / height)),
    };

}

function notify(label, kind, points, key, category) {

    // A tutorial shows only the skill it teaches (Bill, 2 Jan
    // 2027): when the level restricts visibleNotifications, other
    // categories never reach the pool. Unrestricted (null) shows
    // everything, as in high-score challenge mode.
    const visible = gameState.visibleNotifications;
    if (visible && !visible.includes(category)) {
        return;
    }
    const position = playerScreenPosition();
    notifications.add({
        label,
        kind,
        points,
        key: key || `${kind}:${label}`,
        x: position.x,
        y: position.y,
        timeSeconds: gameState.gameTime,
    });

}

function processScoringOutcomes() {

    const outcomes = scoring.getRecentOutcomes();
    let startIndex = 0;
    if (lastScoringOutcome) {
        const index = outcomes.indexOf(lastScoringOutcome);
        startIndex = index >= 0 ? index + 1 : 0;
    }
    for (const outcome of outcomes.slice(startIndex)) {
        if (outcome.type === 'comboBanked') {
            comboFinishedDisplay = {
                points: outcome.bankedPoints,
                lost: false,
                untilGameTime: gameState.gameTime +
                    gameConfig.notifications.comboFinishedSeconds,
            };
        } else if (outcome.type === 'comboBroken' &&
            outcome.lostPotentialPoints > 0) {
            comboFinishedDisplay = {
                points: outcome.lostPotentialPoints,
                lost: true,
                untilGameTime: gameState.gameTime +
                    gameConfig.notifications.comboFinishedSeconds,
            };
        } else if (outcome.type === 'fallPenalty' && outcome.penalty > 0) {
            notify(t('notifications.fallPenalty'), 'penalty', -outcome.penalty,
                `fall:${outcome.timeSeconds}`, 'fallPenalty');
        }
    }
    if (outcomes.length) {
        lastScoringOutcome = outcomes[outcomes.length - 1];
    }

}

function updateNotificationsAndComboHud() {

    processScoringOutcomes();
    // Per-level HUD element switches (Bill, 30 Dec 2026): elements
    // switch on gradually through the tutorials.
    const hudElements = gameState.hudElements || {};
    const container = document.getElementById('notifications');
    const gameArea = document.getElementById('gameArea');
    if (container && gameArea) {
        while (notificationElements.length <
            gameConfig.notifications.maxVisible) {
            const element = document.createElement('div');
            element.className = 'floatingNotification';
            element.hidden = true;
            container.appendChild(element);
            notificationElements.push(element);
        }
        const active = layoutNotifications(
            notifications.update(gameState.gameTime),
            gameArea.clientWidth,
            gameArea.clientHeight
        );
        container.hidden = !hudElements.notifications;
        notificationElements.forEach((element, index) => {
            const item = active[index];
            element.hidden = !item || !hudElements.notifications;
            if (!item) {
                return;
            }
            element.className = `floatingNotification ${item.kind}`;
            element.innerText = item.text;
            element.style.left = `${item.leftPixels}px`;
            element.style.top = `${item.topPixels}px`;
            element.style.opacity = item.opacity.toFixed(2);
        });
    }

    const state = scoring.getState(gameState.levelElapsedSeconds);
    const comboSide = document.getElementById('comboSide');
    const rotationSide = document.getElementById('rotationSide');
    if (comboSide && rotationSide && gameArea) {
        const projected = gameCamera.projectToScreen(
            newPlayer.getPosVector(),
            gameArea.clientWidth || gameConfig.window.width,
            gameArea.clientHeight || gameConfig.window.height
        );
        const centreX = projected.x;
        const bounds = playerScreenBounds(
            gameArea.clientWidth || gameConfig.window.width,
            gameArea.clientHeight || gameConfig.window.height
        );
        const centreY = Math.min(
            gameArea.clientHeight - 60,
            Math.max(60, projected.y)
        );
        const finishedActive = comboFinishedDisplay &&
            gameState.gameTime < comboFinishedDisplay.untilGameTime;
        if (!finishedActive) {
            comboFinishedDisplay = null;
        }
        if (hudElements.combo && finishedActive) {
            comboSide.hidden = false;
            comboSide.className = 'comboSide finished ' +
                (comboFinishedDisplay.lost ? 'finishedLost' : 'finishedBanked');
            document.getElementById('comboSideScore').innerText =
                Math.round(comboFinishedDisplay.points).toLocaleString('en-GB');
            document.getElementById('comboSideMultiplier').innerText = '';
        } else if (hudElements.combo && state.comboActive) {
            comboSide.hidden = false;
            comboSide.className = 'comboSide';
            document.getElementById('comboSideScore').innerText =
                Math.round(state.unbankedPotentialPoints).toLocaleString('en-GB');
            document.getElementById('comboSideMultiplier').innerText =
                t('completion.multiplier', {value: state.multiplier});
            const fraction = Math.min(1, Math.max(0,
                state.comboTimeRemainingSeconds /
                    gameConfig.scoring.comboWindowSeconds));
            document.getElementById('comboSideTimerBar').style.width =
                `${fraction * 100}%`;
        } else {
            comboSide.hidden = true;
        }
        comboSide.style.left = `${Math.max(4,
            Math.min(centreX - 150, bounds.left - 84))}px`;
        comboSide.style.top = `${centreY}px`;
        comboSide.style.width = '76px';

        const rotationState = rotation.getState();
        rotationSide.hidden = !hudElements.rotations ||
            rotationState.pendingRotations <= 0;
        if (!rotationSide.hidden) {
            document.getElementById('rotationSideCount').innerText =
                t('completion.multiplier', {value: rotationState.pendingRotations});
            document.getElementById('rotationSidePoints').innerText =
                Math.round(rotationState.pendingBasePoints).toLocaleString('en-GB');
            rotationSide.style.left = `${Math.min(
                gameArea.clientWidth - 84,
                Math.max(centreX + 74, bounds.right + 8)
            )}px`;
            rotationSide.style.top = `${centreY}px`;
        }

        // Thrust meter below the player, with session score (left
        // end) and time (right end) underneath it, immediately above
        // where trick notifications spawn. Shifted down a bit and
        // kept below the slab's screen bounding box, so the bar
        // never draws over the block even when it is diagonal
        // (Bill, 30 Dec 2026). Only while playing, and each element
        // only when the level switches it on.
        const thrustIndicator = document.getElementById('thrustIndicator');
        if (thrustIndicator) {
            const showCluster = gameState.gameRunning &&
                (hudElements.thrust || hudElements.time ||
                    hudElements.score);
            thrustIndicator.hidden = !showCluster;
            if (showCluster) {
                const halfWidth = 90;
                thrustIndicator.style.left = `${Math.min(
                    gameArea.clientWidth - halfWidth,
                    Math.max(halfWidth, centreX)
                )}px`;
                thrustIndicator.style.top = `${Math.min(
                    gameArea.clientHeight - 44,
                    Math.max(24, projected.y + 58, bounds.bottom + 12)
                )}px`;
                document.getElementById('thrustBarContainer').hidden =
                    !hudElements.thrust;
                document.getElementById('hudStats').hidden =
                    !(hudElements.time || hudElements.score);
                document.getElementById('timeRemaining').hidden =
                    !hudElements.time;
                document.getElementById('playerScore').hidden =
                    !hudElements.score;
            }
        }
    }

}

function eventContext() {

    return {
        timeSeconds: gameState.levelElapsedSeconds,
        frame: gameState.frame,
    };

}

function capturePreStepPlayerState() {

    const position = newPlayer.getPosVector();
    const linearVelocity = newPlayer.getLinearVelocity();
    preStepPlayerState = {
        position: {x: position.x, y: position.y, z: position.z},
        linearVelocity,
        angularVelocity: newPlayer.getAngularVelocity(),
        speed: Math.hypot(
            linearVelocity.x,
            linearVelocity.y,
            linearVelocity.z
        ),
    };

}

function selectedLevel() {

    const level = levels.getLevelById(gameState.selectedLevelId);
    if (!level) {
        throw new Error(`Unknown selected level: ${gameState.selectedLevelId}`);
    }
    return level;

}

function currentLevel() {

    return validateLevel(selectedLevel());

}

// Repeatable level loading: unload the previous level's geometry,
// physics, skybox and environment cubemap, then load the selected level.
// The player body/mesh persists across levels; only its environment map
// and spawn/reset state change. No-op when the selected level is already
// loaded, so reset/retry do not rebuild the level.
function loadSelectedLevel() {

    const level = selectedLevel();
    if (gameState.loadedLevelId === level.id &&
        newGround.getLoadedLevelId() === level.id &&
        skybox.getLoadedLevelId() === level.id) {
        return level;
    }

    newGround.unloadLevel(scene, physicsWorld);
    skybox.unload(scene);
    disposeEnvironmentMap();
    gameState.loadedLevelId = null;

    skybox.loadForLevel(level, scene);
    newPlayer.setEnvironmentForLevel(level);
    newGround.loadLevel(level, scene, physicsWorld);
    gameState.level = level.number;
    gameState.loadedLevelId = level.id;
    gameState.levelLoadCount++;
    return level;

}

// Debug-only proof of repeatable loading: force a full unload/dispose and
// reload of the selected level, then reset it. Wired to the Tuning tab
// button in htmlSetup.js; not a player-facing control.
window.addEventListener('block:reload-level', function() {
    if (!physicsWorld) return;
    const wasRunning = gameState.gameRunning;
    const wasIntro = gameState.screen === 'levelIntro';
    newGround.unloadLevel(scene, physicsWorld);
    skybox.unload(scene);
    disposeEnvironmentMap();
    gameState.loadedLevelId = null;
    resetLevel(wasRunning || wasIntro, {skipIntro: wasRunning});
    const button = document.getElementById('debugReloadLevel');
    if (button) {
        button.innerText =
            `Level reloaded (${gameState.loadedLevelId}, load ${gameState.levelLoadCount})`;
    }
});

// Debug teleport to the goal (Bill, 28 Dec 2026): browser checks
// cannot thrust reliably enough to finish levels, so drop the slab
// onto the finish block and let the normal finish trigger complete
// the level. Wired to the desktop debug Tuning tab and, for
// touch-viewport checks, an in-game button shown only with
// ?teleport=1 in the URL. Input scripts that play levels properly
// are the long-term replacement.
window.addEventListener('block:teleport-goal', function() {
    if (!gameState.gameRunning) return;
    const finish = currentLevel().blocks.find(
        (block) => block.type === 'finish');
    if (!finish) return;
    newPlayer.reset(
        {x: finish.x, y: finish.top + 2, z: finish.z}, false);
    gameCamera.follow(newPlayer.getPosVector(), 0, true);
});

// Debug skip to next checkpoint (Bill, 30 Dec 2026): drop the slab
// above the first unvisited checkpoint in level order, so its
// trigger, scoring and respawn update all happen normally. Levels
// may have several checkpoints (checkpoint tutorial, future levels):
// each press advances to the next unvisited one, and once none are
// missing a further press goes to the goal, so repeated presses walk
// the whole level. Same surfaces as teleport-to-goal: desktop debug
// Tuning tab and ?teleport=1.
window.addEventListener('block:skip-checkpoint', function() {
    if (!gameState.gameRunning) return;
    const level = currentLevel();
    const missingId = checkpoints.getState().missingIds[0];
    const target = missingId ?
        level.blocks.find((block) => block.id === missingId) :
        level.blocks.find((block) => block.type === 'finish');
    if (!target) return;
    newPlayer.reset(
        {x: target.x, y: target.top + 2, z: target.z}, false);
    gameCamera.follow(newPlayer.getPosVector(), 0, true);
});

function frontendContext() {

    const catalogue = levels.listLevels();
    const completed = progressionStore.getState().completedLevelIds;
    return {
        coarse: window.matchMedia('(pointer: coarse)').matches,
        focusIndex: gameState.menuFocusIndex,
        selectedLevel: selectedLevel(),
        groups: levels.categories.map((category) => ({
            id: category.id,
            levels: catalogue
                .filter((level) => level.category === category.id)
                .map((level) => ({
                    level,
                    completed: completed.includes(level.id),
                    unlocked: progressionStore.isUnlocked(level),
                    requirement: unlockRequirement(level, catalogue),
                    record: level.category === 'tutorial' &&
                            !progressionStore.isHighScoresUnlocked() ?
                        null : recordStore.loadAnyVersion(
                            level.number, level.version),
                })),
        })),
        achievements: achievementStore.list({
            catalogue,
            completedLevelIds: completed,
        }),
        allUnlocked: progressionStore.getState().allUnlocked,
        speedPreservation:
            gameConfig.player.movement.overspeedPreservation,
        confirmResetProgress: Boolean(gameState.confirmResetProgress),
    };

}

function showMainMenu() {

    resetLevel(false);
    gameState.screen = 'mainMenu';
    gameState.menuFocusIndex = 0;
    gameState.frontendVersion++;

}

// Switching levels needs a cover: geometry/physics rebuild is fast, but
// skybox/environment textures load asynchronously and would otherwise
// pop in over a blank sky. Reuse the boot loading screen styles without
// the logo (htmlSetup #levelLoadingScreen), with a short minimum display
// so it does not flash, and no cover at all when the level is already
// loaded (retry/restart/replay).
async function launchSelectedLevel() {

    if (gameState.levelLoading) {
        return;
    }
    const level = selectedLevel();
    if (gameState.loadedLevelId === level.id) {
        resetLevel(true);
        return;
    }
    gameState.levelLoading = true;
    const cover = document.getElementById('levelLoadingScreen');
    if (cover) cover.hidden = false;
    const shownAt = performance.now();
    try {
        loadSelectedLevel();
        // Never let a texture load that fails to settle block PLAY
        // forever: after the timeout the level starts anyway and
        // the skybox/environment pop in when they arrive.
        await Promise.race([
            Promise.all([
                skybox.whenReady(),
                whenEnvironmentReady(),
            ]),
            new Promise((resolve) =>
                window.setTimeout(resolve, 3000)),
        ]);
        const elapsed = performance.now() - shownAt;
        if (elapsed < 400) {
            await new Promise((resolve) =>
                window.setTimeout(resolve, 400 - elapsed));
        }
    } finally {
        if (cover) cover.hidden = true;
        gameState.levelLoading = false;
    }
    resetLevel(true);

}

// Reset progress: progression, records and achievements in this
// browser only. Selection returns to the first catalogue level.
function resetAllProgress() {

    createRecordStore(window.localStorage).clearAll();
    achievementStore.reset();
    gameState.selectedLevelId = progressionStore.resetProgress();
    gameState.record = null;
    gameState.newRecords = [];
    gameState.newRecordFields = [];
    gameState.confirmResetProgress = false;
    gameState.recordsVersion = (gameState.recordsVersion || 0) + 1;
    gameState.frontendVersion++;

}

window.addEventListener('block:unlock-all', function() {
    progressionStore.unlockAll();
    gameState.frontendVersion++;
});
window.addEventListener('block:reset-progress', function() {
    resetAllProgress();
});

function handleFrontendAction(action, dataset = {}) {

    if (action === 'toggleSpeedPreservation') {
        gameConfig.player.movement.overspeedPreservation =
            !gameConfig.player.movement.overspeedPreservation;
        try {
            window.localStorage.setItem(SETTINGS_KEY, JSON.stringify({
                ...loadSettings(),
                speedPreservation:
                    gameConfig.player.movement.overspeedPreservation,
            }));
        } catch (error) {
            // Setting still applies for this session.
        }
        gameState.confirmResetProgress = false;
        gameState.frontendVersion++;
        return;
    }
    if (action === 'unlockAll') {
        progressionStore.unlockAll();
        gameState.confirmResetProgress = false;
        gameState.frontendVersion++;
        return;
    }
    if (action === 'resetProgress') {
        if (!gameState.confirmResetProgress) {
            gameState.confirmResetProgress = true;
            gameState.frontendVersion++;
            return;
        }
        resetAllProgress();
        return;
    }
    if (action === 'selectLevel') {
        // Selection only: the level itself loads on PLAY, behind the
        // level loading cover, so Back/select never rebuilds the scene.
        if (progressionStore.selectLevel(dataset.levelId)) {
            gameState.selectedLevelId = dataset.levelId;
            gameState.screen = 'mainMenu';
            gameState.menuFocusIndex = 0;
            gameState.frontendVersion++;
        }
        return;
    }
    if (action === 'play') {
        launchSelectedLevel();
        return;
    }
    if (action === 'retry') {
        resetLevel(true);
        return;
    }
    if (action === 'mainMenu' && gameState.screen === 'gameOver') {
        showMainMenu();
        return;
    }
    const next = transition(gameState.screen, action);
    if (next !== gameState.screen) {
        gameState.screen = next;
        if (next === 'mainMenu') gameState.menuFocusIndex = 0;
        if (next === 'title') gameState.titleIdleSeconds = 0;
        gameState.frontendVersion++;
    }

}

frontend.setup((action, dataset) => {
    gameState.frontendAction = {action, dataset};
});

function recordCountedCompletion(level, result) {

    if (!result || !result.counts) {
        return {highScoresJustUnlocked: false};
    }
    const completion = progressionStore.completeLevel(level.id);
    achievementStore.evaluate({
        catalogue: levels.listLevels(),
        completedLevelIds: progressionStore.getState().completedLevelIds,
        result,
    });
    return completion;

}

// Simple tutorial completion (plan Step 2 Pass 2): until the
// high-score latch flips, tutorial runs register no records and
// show one simple screen instead of the breakdown/bonus/records
// pages. The run that finishes the last tutorial announces the
// unlock and itself registers no record; replays do.
function prepareCompletion(level, result) {

    const simple = level.category === 'tutorial' &&
        !progressionStore.isHighScoresUnlocked();
    gameState.simpleCompletion = simple;
    gameState.highScoresJustUnlocked = false;
    return simple;

}

function storeCompletionRecord(level, result) {

    if (gameState.simpleCompletion) {
        gameState.record = null;
        gameState.newRecords = [];
        gameState.newRecordFields = [];
        return;
    }
    const stored = recordStore.update(level, {
        ...result,
        finalScore: gameState.finalBreakdown.totalScore,
        completionTimeSeconds: gameState.completionTimeSeconds,
    });
    gameState.record = stored.record;
    gameState.newRecords = stored.newRecords;
    gameState.newRecordFields = stored.newRecordFields || [];

}

// Next level for the final completion screen (Bill, 30 Dec 2026,
// plan Step 1/D5): catalogue order across categories, offered only
// when that level exists and is unlocked for this player — so a run
// that did not meet all criteria (next level still locked) and the
// final catalogue level both get no Next Level button.
function refreshCompletionNextLevel(level) {

    const catalogue = levels.listLevels();
    const nextId = nextLevelId(level, catalogue);
    const next = nextId ? levels.getLevelById(nextId) : null;
    gameState.completionNextLevelId =
        next && progressionStore.isUnlocked(next) ? next.id : null;

}

function handleCompletionAction(action) {

    if (action === 'nextLevel' && gameState.completionNextLevelId) {
        if (progressionStore.selectLevel(
                gameState.completionNextLevelId)) {
            gameState.selectedLevelId = gameState.completionNextLevelId;
            // Loading cover + intro screens run as normal.
            launchSelectedLevel();
            return;
        }
    }
    if (action === 'replay') {
        // Like Retry: intro screens show again.
        resetLevel(true);
        return;
    }
    showMainMenu();

}

function resetLevel(startImmediately, options = {}) {

    loadSelectedLevel();
    const level = currentLevel();
    respawnPosition = Object.assign({}, level.spawn);

    // Intro screens gate the start (Bill, 29 Dec 2026): like the
    // post-level screens, each takes input to clear, and the game —
    // physics, timer, moving blocks and the spawn drop — stays frozen
    // until the last one is cleared. Quick restart (R) skips them.
    const showIntro = startImmediately && !options.skipIntro;
    gameState.preGame = !startImmediately;
    gameState.gameRunning = startImmediately && !showIntro;
    gameState.levelComplete = false;
    gameState.gameOver = false;
    gameState.score = 0;
    gameState.levelElapsedSeconds = 0;
    gameState.timeLimitSeconds = level.timeLimitSeconds;
    gameState.timeRemainingSeconds = level.timeLimitSeconds;
    gameState.completionTimeSeconds = 0;
    gameState.checkpointReached = false;
    gameState.earlyFinal = false;
    gameState.phase = showIntro ? 'levelIntro' :
        startImmediately ? 'playing' : 'preGame';
    gameState.screen = showIntro ? 'levelIntro' :
        startImmediately ? 'playing' : 'title';
    gameState.titleIdleSeconds = 0;
    gameState.paused = false;
    gameState.pausePhysics = showIntro;
    gameState.introNav = null;
    gameState.introScreenIndex = 0;
    gameState.introNavReadyAt = performance.now() + 350;
    gameState.introLevelLabel = `${level.id} — ${level.name}`;
    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const challengeMode = level.category === 'tutorial' &&
        progressionStore.isHighScoresUnlocked();
    gameState.introScreens = !showIntro ? [] : challengeMode ?
        // Replay for high scores: one screen, no clicking through
        // the lesson again (Bill, 2 Jan 2027).
        [{heading: gameState.introLevelLabel,
            body: t('completion.challengeIntro'), controls: null}] :
        levels.introScreensForLevel(level, coarse).map((screen) => ({
            heading: screen.headingKey ? t(screen.headingKey) :
                gameState.introLevelLabel,
            body: t(screen.bodyKey),
            controls: screen.includeControls ? t(coarse ?
                'title.mobileControls' : 'title.desktopControls') : null,
        }));
    gameState.stepFrames = 0;
    gameState.levelMode = level.mode;
    gameState.levelVersion = level.version;
    gameState.hudElements = levels.hudElementsForLevel(level);
    gameState.visibleNotifications =
        levels.visibleNotificationsForLevel(level);
    gameState.challengeMode = challengeMode;
    if (challengeMode) {
        // High-score mode (Step 3, Bill 2 Jan 2027): full UI back
        // including T1's thrust button/bar, arbitrary time limit
        // to bound score farming, normal fall penalty (D4).
        for (const name of levels.hudElementNames) {
            gameState.hudElements[name] = true;
        }
        gameState.visibleNotifications = null;
        gameState.timeLimitSeconds =
            level.challengeTimeLimitSeconds ?? 30;
        gameState.timeRemainingSeconds = gameState.timeLimitSeconds;
    }
    gameState.finalBreakdown = null;
    gameState.completionScreen = 1;
    gameState.completionNavReadyAt = 0;
    gameState.completionNextLevelId = null;
    gameState.simpleCompletion = false;
    gameState.checkpointBreakdown = [];
    gameState.highScoresJustUnlocked = false;
    gameState.completionAction = null;
    gameState.finalCrossing = null;
    gameState.record = recordStore.loadAnyVersion(level.number, level.version);
    gameState.newRecords = [];
    gameState.newRecordFields = [];
    levelFallPenalty = challengeMode ? {
        percent: gameConfig.scoring.fallPenaltyPercent,
        minimum: gameConfig.scoring.fallPenaltyMinimum,
    } : {
        percent: level.fallPenaltyPercent,
        minimum: level.fallPenaltyMinimum ??
            gameConfig.scoring.fallPenaltyMinimum,
    };
    scoring = createScoringState({
        ...gameConfig.scoring,
        fallPenaltyPercent: levelFallPenalty.percent,
        fallPenaltyMinimum: levelFallPenalty.minimum,
    });
    checkpoints = createCheckpointTracker(level, {
        ...gameConfig.checkpoints,
        tileThickness: gameConfig.tile.thickness,
    });
    newGround.resetCheckpointVisuals();
    gameState.resetGraceSeconds = 0.3;
    gameState.respawnLockoutSeconds = 0;
    gameState.collisionImpulse = 0;
    gameState.collisionImpulseMax = 0;
    displayedMessageState = null;

    // Spawn drop only when play actually starts (not behind the
    // title/menu, and not on fall respawn): landing impact starts
    // the combo, so get moving to keep it alive. Behind the intro
    // screens the slab hangs at spawn height, physics frozen, and
    // the drop begins when the last screen is cleared. Per-level
    // setting (Bill, 29 Dec 2026): tutorials declare
    // spawnDrop: false for a gentle spawn; other levels use the
    // gameConfig defaults unless they override them.
    const spawnDrop = levels.spawnDropForLevel(
        level, gameConfig.player.spawn);
    newPlayer.reset(
        startImmediately ? {
            ...level.spawn,
            y: level.spawn.y + spawnDrop.heightOffset,
        } : level.spawn,
        true,
        startImmediately ? spawnDrop.downwardVelocity : 0
    );
    scoring.reset();
    lastScoringOutcome = null;
    comboFinishedDisplay = null;
    notifications.clear();
    awards.updateOptions({faceTouchMode: level.faceTouches || 'normal'});
    awards.reset();
    rotation.reset();
    gameplayEvents.reset(
        startImmediately ? 'levelStart' : 'levelReset',
        eventContext()
    );
    gameCamera.follow(newPlayer.getPosVector(), 0, true);
    clock.getDelta();

}

// Last intro screen cleared: unfreeze and start the run. The spawn
// drop, timer and moving blocks all begin from here.
function startLevelAfterIntro() {

    gameState.introScreens = [];
    gameState.introScreenIndex = 0;
    gameState.screen = 'playing';
    gameState.phase = 'playing';
    gameState.pausePhysics = false;
    gameState.gameRunning = true;
    gameState.resetGraceSeconds = 0.3;
    clock.getDelta();

}

// Back/Next through the intro screens, mirroring the post-level
// screens: Back on the first screen returns to the main menu, Next
// on the last starts the level. A short guard after each change
// stops a held or double input skipping a screen unseen.
function handleIntroNav(nav) {

    if (gameState.screen !== 'levelIntro' ||
        performance.now() < (gameState.introNavReadyAt || 0)) {
        return;
    }
    gameState.introNavReadyAt = performance.now() + 350;
    if (nav === 'back') {
        if (gameState.introScreenIndex > 0) {
            gameState.introScreenIndex--;
        } else {
            showMainMenu();
        }
    } else if (gameState.introScreenIndex <
        gameState.introScreens.length - 1) {
        gameState.introScreenIndex++;
    } else {
        startLevelAfterIntro();
    }

}

function respawnPlayer() {

    gameState.resetGraceSeconds = Math.max(
        0.3,
        gameConfig.respawn.lockoutSeconds
    );
    gameState.respawnLockoutSeconds = gameConfig.respawn.lockoutSeconds;
    rotation.discard();
    newPlayer.reset(respawnPosition, true);
    gameplayEvents.reset('respawn', eventContext());
    gameCamera.follow(newPlayer.getPosVector(), 0, true);

}

function updateRespawnMessage() {

    const element = document.getElementById('respawnMessage');
    if (element) {
        element.hidden = !(
            gameState.gameRunning &&
            gameState.respawnLockoutSeconds > 0
        );
    }
}

function buildFinalBreakdown(result, awardState, mode) {
    const crossing = gameState.finalCrossing || {};
    const timeRemaining = mode === 'goal' ?
        Math.max(0, gameState.timeRemainingSeconds) : 0;
    const bonus = {
        timeRemainingSeconds: timeRemaining,
        timeBonus: mode === 'goal' ? Math.round(
            timeRemaining * gameConfig.checkpoints.timeBonusPointsPerSecond
        ) : 0,
        allSixBlocks: awardState.allSixBlocks,
        allSixFacesBonus: awardState.allSixFacesBonusTotal,
        goalCentreDistance: mode === 'goal' ?
            (crossing.centreDistance ?? null) : null,
        goalCentreBonus: mode === 'goal' &&
                crossing.centreDistance != null ? Math.round(
            gameConfig.checkpoints.goalCentreMaxPoints * Math.max(0,
                1 - crossing.centreDistance /
                    gameConfig.checkpoints.goalCentreFalloffDistance)
        ) : 0,
        goalRotationDegrees: mode === 'goal' ?
            (crossing.rotationDegrees ?? null) : null,
        goalAlignmentBonus: mode === 'goal' &&
                crossing.rotationDegrees != null ? Math.round(
            gameConfig.checkpoints.goalAlignmentMaxPoints * Math.max(0,
                1 - crossing.rotationDegrees /
                    gameConfig.checkpoints.goalAlignmentFalloffDegrees)
        ) : 0,
    };
    bonus.totalBonus = bonus.timeBonus + bonus.allSixFacesBonus +
        bonus.goalCentreBonus +
        bonus.goalAlignmentBonus;
    return {
        mode,
        bankedScore: result.bankedScore,
        sessionScore: result.bankedScore,
        completionTimeSeconds: gameState.completionTimeSeconds,
        bestBankedComboPoints: result.bestBankedComboPoints || 0,
        highestBankedComboActions: result.highestBankedComboActions || 0,
        highestBankedMultiplier: result.highestBankedMultiplier || 0,
        categoryStats: result.categoryStats || {},
        fallPenaltyTotal: result.fallPenaltyTotal || 0,
        fallCount: result.fallCount || 0,
        lostComboPotentialTotal: result.lostComboPotentialTotal || 0,
        facesTouched: awardState.facesTouched,
        bonus,
        totalBonus: bonus.totalBonus,
        totalScore: result.bankedScore + bonus.totalBonus,
        finalScore: result.bankedScore + bonus.totalBonus,
    };
}

function finishLevel() {

    gameState.completionTimeSeconds = gameState.levelElapsedSeconds;
    addPendingRotationsToCombo('finalCheckpoint');
    const awardState = awards.getState();
    const provisional = buildFinalBreakdown(
        {bankedScore: 0}, awardState, 'goal'
    );
    const result = scoring.finalise({
        mode: 'goal',
        successful: true,
        timeSeconds: gameState.levelElapsedSeconds,
        finalBreakdownPoints: provisional.totalBonus,
    });
    gameState.finalBreakdown = buildFinalBreakdown(result, awardState, 'goal');
    gameState.score = gameState.finalBreakdown.sessionScore;
    gameState.completionScreen = 1;
    gameState.completionNavReadyAt = performance.now() + 700;
    prepareCompletion(currentLevel(), result);
    storeCompletionRecord(currentLevel(), result);
    gameState.highScoresJustUnlocked =
        recordCountedCompletion(currentLevel(), result)
            .highScoresJustUnlocked;
    refreshCompletionNextLevel(currentLevel());
    gameState.pausePhysics = true;
    gameState.phase = 'levelComplete';
    gameState.screen = 'levelComplete';
    gameState.levelComplete = true;
    gameState.gameRunning = false;
    newPlayer.stop();

}

function timeOut() {

    const level = currentLevel();
    gameState.timeRemainingSeconds = 0;
    gameState.completionTimeSeconds = gameState.levelElapsedSeconds;
    if (level.mode === 'trick') {
        const awardState = awards.getState();
        const provisional = buildFinalBreakdown(
            {bankedScore: 0}, awardState, 'trick'
        );
        const result = scoring.finalise({
            mode: 'trick',
            timeSeconds: gameState.levelElapsedSeconds,
            finalBreakdownPoints: provisional.totalBonus,
        });
        gameState.finalBreakdown =
            buildFinalBreakdown(result, awardState, 'trick');
        gameState.score = gameState.finalBreakdown.sessionScore;
        gameState.completionScreen = 1;
        gameState.completionNavReadyAt = performance.now() + 700;
        prepareCompletion(level, result);
        storeCompletionRecord(level, result);
        gameState.highScoresJustUnlocked =
            recordCountedCompletion(level, result)
                .highScoresJustUnlocked;
        refreshCompletionNextLevel(level);
        gameState.levelComplete = true;
        gameState.pausePhysics = true;
        gameState.phase = 'levelComplete';
        gameState.screen = 'levelComplete';
    } else {
        scoring.finalise({
            mode: 'goal',
            successful: false,
            reason: 'goalTimeout',
            timeSeconds: gameState.levelElapsedSeconds,
        });
        gameState.score = scoring.getState().bankedScore;
        gameState.gameOver = true;
        gameState.pausePhysics = true;
        gameState.phase = 'gameOver';
        gameState.screen = 'gameOver';
    }
    gameState.gameRunning = false;
    newPlayer.stop();

}

let displayedFrontendState = null;

function updateMessageArea() {

    if (isFrontendScreen(gameState.screen)) {
        const frontendState =
            `${gameState.screen}:${gameState.frontendVersion}`;
        if (frontendState !== displayedFrontendState) {
            frontend.render(gameState.screen, frontendContext());
            displayedFrontendState = frontendState;
        }
    } else if (displayedFrontendState !== null) {
        frontend.hide();
        displayedFrontendState = null;
    }

    let messageState = null;

    if (gameState.levelComplete) {
        messageState = `levelComplete:${gameState.completionScreen || 1}:${gameState.recordsVersion || 0}`;
    } else if (gameState.gameOver) {
        messageState = 'gameOver';
    } else if (gameState.screen === 'levelIntro') {
        messageState = `levelIntro:${gameState.introScreenIndex}:` +
            `${gameState.introScreens.length}`;
    }

    const messageArea = document.getElementById('messageArea');
    messageArea.hidden = messageState === null;
    // Post-level button stack sits under the message panel.
    const postLevelStack = document.getElementById('postLevelStack');
    if (postLevelStack) {
        const showStack = Boolean(gameState.levelComplete ||
            gameState.gameOver || gameState.screen === 'levelIntro');
        postLevelStack.hidden = !showStack;
        if (showStack) {
            postLevelStack.style.top =
                `${messageArea.offsetTop + messageArea.offsetHeight + 14}px`;
        }
    }
    // Completion/intro buttons must never linger into gameplay (e.g.
    // over the mobile THRUST button after End -> start).
    const showCompletionButtons = Boolean(gameState.levelComplete);
    for (const id of ['completionBackButton', 'completionNextButton']) {
        const button = document.getElementById(id);
        if (button && !showCompletionButtons) {
            button.hidden = true;
        }
    }
    if (gameState.screen !== 'levelIntro') {
        for (const id of ['introBackButton', 'introNextButton']) {
            const button = document.getElementById(id);
            if (button) button.hidden = true;
        }
    }
    if (!gameState.gameOver) {
        for (const id of ['gameOverRetryButton', 'gameOverMenuButton']) {
            const button = document.getElementById(id);
            if (button) button.hidden = true;
        }
    }
    const thrustButton = document.getElementById('touchThrustButton');
    if (thrustButton) {
        // No THRUST button on levels that have not taught thrust
        // yet (T1 Goal Placement, Bill 1 Jan 2027).
        thrustButton.style.visibility =
            gameState.hudElements.thrust ? '' : 'hidden';
    }
    const touchControls = document.getElementById('touchControls');
    if (touchControls) {
        touchControls.style.visibility = (showCompletionButtons ||
            gameState.gameOver || gameState.screen === 'levelIntro' ||
            isFrontendScreen(gameState.screen)) ?
            'hidden' : '';
    }

    if (messageState && messageState !== displayedMessageState) {
        htmlSetup.populatePlayerArea(messageState.split(':')[0]);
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

    // One-time engine/player setup is separate from per-level loading:
    // loadSelectedLevel() can unload and reload levels from here on.
    loadSelectedLevel();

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
function applyLoadingStrings() {
    document.title = t('loading.title');
    const setText = (id, key) => {
        const element = document.getElementById(id);
        if (element) element.innerText = t(key);
    };
    setText('loadingText', 'loading.loading');
    setText('loadingErrorTitle', 'loading.couldNotStart');
    setText('loadingErrorMessage', 'loading.loadingFailed');
    setText('loadingReload', 'loading.reload');
}

function initialiseGame() {
    applyLoadingStrings();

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

    // Schedule the next frame first: an exception in one frame must
    // not kill the loop (and with it PLAY, which is consumed in the
    // frame) for the rest of the session.
    if (renderLoopStarted) {
        requestAnimationFrame(renderFrame);
    }
    gameState.frame++;

    // Clamp long frames, such as returning from another browser tab, so
    // physics and the timer do not jump forwards all at once.
    let deltaTime = Math.min(clock.getDelta(), 0.05);
    if (gameState.paused) {
        if ((gameState.stepFrames || 0) > 0) {
            gameState.stepFrames--;
            deltaTime = 1 / 60;
        } else {
            deltaTime = 0;
        }
    }
    scoring.updateConfig({
        ...gameConfig.scoring,
        fallPenaltyPercent: levelFallPenalty.percent ??
            gameConfig.scoring.fallPenaltyPercent,
        fallPenaltyMinimum: levelFallPenalty.minimum ??
            gameConfig.scoring.fallPenaltyMinimum,
    });
    awards.updateOptions(gameConfig.awards);
    gameState.gameTimeDelta = deltaTime;
    gameState.gameTime += deltaTime;

    if (deltaTime > 0) {
        gameState.fps = 1 / deltaTime;
    }

    if (gameState.frame > 100) {
        if (gameState.fps > gameState.fpsMax) {gameState.fpsMax = gameState.fps;}
        if (gameState.fps < gameState.fpsMin) {gameState.fpsMin = gameState.fps;}
    }

    if (gameState.completionNav) {
        const nav = gameState.completionNav;
        gameState.completionNav = null;
        if (gameState.levelComplete &&
            performance.now() >= (gameState.completionNavReadyAt || 0)) {
            gameState.completionNavReadyAt = performance.now() + 350;
            if (gameState.simpleCompletion &&
                gameState.highScoresJustUnlocked &&
                (gameState.completionScreen || 1) === 1 &&
                nav !== 'back') {
                gameState.completionScreen = 2;
            } else if (gameState.simpleCompletion &&
                gameState.highScoresJustUnlocked && nav === 'back') {
                gameState.completionScreen = 1;
            } else if (gameState.simpleCompletion) {
                handleCompletionAction(gameState.completionNextLevelId ?
                    'nextLevel' : 'mainMenu');
            } else if (nav === 'back') {
                gameState.completionScreen = Math.max(
                    1, (gameState.completionScreen || 1) - 1
                );
            } else if ((gameState.completionScreen || 1) < 3) {
                gameState.completionScreen =
                    (gameState.completionScreen || 1) + 1;
            } else {
                // Enter/Space on the final screen takes the primary
                // action: Next Level when offered, else Main Menu.
                handleCompletionAction(gameState.completionNextLevelId ?
                    'nextLevel' : 'mainMenu');
            }
        }
    }

    if (gameState.completionAction) {
        const action = gameState.completionAction;
        gameState.completionAction = null;
        // Same input guard as completion navigation, so a held
        // THRUST/Enter cannot click through into the next level.
        if (gameState.levelComplete &&
            (gameState.simpleCompletion ||
                (gameState.completionScreen || 1) === 3) &&
            performance.now() >= (gameState.completionNavReadyAt || 0)) {
            gameState.completionNavReadyAt = performance.now() + 350;
            handleCompletionAction(action);
        }
    }

    if (gameState.levelComplete && gameState.finalBreakdown) {
        gameState.score = (gameState.completionScreen || 1) === 1 ?
            gameState.finalBreakdown.sessionScore :
            gameState.finalBreakdown.totalScore;
    }

    if (gameState.screen === 'title') {
        gameState.titleIdleSeconds += deltaTime;
    }
    if (gameState.frontendAction) {
        const {action, dataset} = gameState.frontendAction;
        gameState.frontendAction = null;
        handleFrontendAction(action, dataset);
        deltaTime = 0;
    }

    if (gameState.introNav) {
        const nav = gameState.introNav;
        gameState.introNav = null;
        handleIntroNav(nav);
        deltaTime = 0;
    }

    if (gameState.startRequested) {
        gameState.startRequested = false;
        // R is a quick restart: straight back into the level, no
        // intro screens to clear again.
        resetLevel(true, {skipIntro: true});
        deltaTime = 0;
    }

    if (gameState.gameRunning) {

        const level = currentLevel();
        gameState.levelElapsedSeconds += deltaTime;
        // Tutorials have no timer: timeRemaining stays null and the
        // timeout below never fires.
        gameState.timeRemainingSeconds =
            gameState.timeLimitSeconds == null ?
            null : gameState.timeLimitSeconds -
                gameState.levelElapsedSeconds;
        gameState.resetGraceSeconds = Math.max(
            0,
            gameState.resetGraceSeconds - deltaTime
        );
        gameState.respawnLockoutSeconds = Math.max(
            0,
            gameState.respawnLockoutSeconds - deltaTime
        );

        if (gameState.respawnLockoutSeconds > 0) {
            newPlayer.stop();
        } else {
            newPlayer.move(deltaTime);
        }
        newPlayer.regenThrust(deltaTime);

        if (gameState.timeRemainingSeconds !== null &&
            gameState.timeRemainingSeconds <= 0) {
            timeOut();
        }

    }

    if (!gameState.pausePhysics) {
        if (gameState.gameRunning) {
            newGround.updateMotion(gameState.levelElapsedSeconds);
        }
        capturePreStepPlayerState();
        // detectCollisions runs per physics substep via the internal
        // tick callback registered in setupPhysicsWorld.
        updatePhysics(deltaTime);
        if (gameState.gameRunning) {
            const rotationState = rotation.observe(
                newPlayer.getRotQuaternion(),
                gameplayEvents.isAirborne()
            );
            if (rotationState.newHalfRotations > 0) {
                scoring.extendCombo(gameState.levelElapsedSeconds);
            }
        }
    }

    // Ammo's motion state can report the pre-reset position for a frame.
    // Ignore finish/fall checks briefly after a reset so restarting from
    // the finish block does not immediately complete the new attempt.
    if (gameState.gameRunning && gameState.resetGraceSeconds <= 0) {

        const playerPosition = newPlayer.getPosVector();
        const fromPosition = preStepPlayerState ?
            preStepPlayerState.position : playerPosition;
        const checkpointResults = checkpoints.observeSegment(
            fromPosition,
            playerPosition,
            {
                overallSpeed: newPlayer.getSpeed(),
                angularSpeed: (() => {
                    const angular = newPlayer.getAngularVelocity();
                    return Math.hypot(angular.x, angular.y, angular.z);
                })(),
                hasContact: !gameplayEvents.isAirborne(),
                playerHalfExtents: {
                    x: gameConfig.player.dimensions.width / 2,
                    y: gameConfig.player.dimensions.height / 2,
                    z: gameConfig.player.dimensions.length / 2,
                },
                playerQuaternion: newPlayer.getRotQuaternion(),
            }
        );
        let finished = false;
        for (const result of checkpointResults) {
            gameplayEvents.emit('checkpointCrossed', {
                blockId: result.checkpointId,
                checkpointKind: result.kind,
                height: result.height,
                overallSpeed: result.overallSpeed,
                crossingPoint: result.crossingPoint,
                preStepLinearVelocity: preStepPlayerState ?
                    preStepPlayerState.linearVelocity : null,
            }, eventContext());
            if (result.type === 'checkpoint') {
                gameState.checkpointReached = true;
                respawnPosition = result.respawnPosition;
                // Checkpoints restore thrust (Bill, 2 Jan 2027).
                newPlayer.restoreThrust();
                newGround.setCheckpointVisited(result.checkpointId);
                scoring.addEvent({
                    type: 'checkpoint',
                    basePoints: result.basePoints,
                    timeSeconds: gameState.levelElapsedSeconds,
                    checkpointId: result.checkpointId,
                    varietyKey: `checkpoint:${result.checkpointId}`,
                });
                // Keep each contribution for the tutorial
                // completion breakdown (Bill, 2 Jan 2027); the
                // live notification shows only the total.
                gameState.checkpointBreakdown.push({
                    visitedCount: result.visitedCount,
                    requiredCount: result.requiredCount,
                    heightPoints: result.heightBonus,
                    speedPoints: result.speedBonus,
                    spinPoints: result.spinBonus,
                    totalPoints: result.basePoints,
                });
                notify(
                    t('notifications.checkpoint', {visited: result.visitedCount, required: result.requiredCount}),
                    'trick',
                    result.basePoints,
                    `checkpoint:${result.checkpointId}`, 'checkpoint'
                );
            } else if (result.type === 'finalCheckpoint') {
                gameState.finalCrossing = result;
                finished = true;
            } else if (result.type === 'earlyFinal') {
                gameState.earlyFinal = true;
                gameState.score = 0;
                gameState.gameOver = true;
                gameState.pausePhysics = true;
                gameState.phase = 'gameOver';
                gameState.screen = 'gameOver';
                gameState.gameRunning = false;
                rotation.discard();
                newPlayer.stop();
                notify(t('notifications.checkpointsMissing'), 'penalty', null,
                    'earlyFinal', 'checkpointsMissing');
            }
        }
        if (finished) {
            finishLevel();
        } else if (
            playerPosition.y < gameConfig.player.movement.fallY
        ) {
            gameplayEvents.emit('fellOutOfWorld', {
                reason: 'belowFallY',
                position: {
                    x: playerPosition.x,
                    y: playerPosition.y,
                    z: playerPosition.z,
                },
                overallSpeed: newPlayer.getSpeed(),
            }, eventContext());
            scoring.applyFall(gameState.levelElapsedSeconds);
            gameState.score = scoring.getState().bankedScore;
            respawnPlayer();
        }

    }

    if (gameState.objectFocus) {
        gameCamera.follow(newPlayer.getPosVector(), deltaTime, false);
    } else {
        gameCamera.setLookAtVector(newPlayer.getPosVector());
    }

    updateMessageArea();
    // Keep the sun (and its shadow camera) centred on the player.
    const sunTarget = newPlayer.getPosVector();
    sunlight.position.set(
        sunTarget.x + 20, sunTarget.y + 40, sunTarget.z + 15);
    sunlight.target.position.set(sunTarget.x, sunTarget.y, sunTarget.z);
    sunlight.target.updateMatrixWorld();
    gameCamera.render(renderer, scene);
    if (gameState.gameRunning) {
        const angularVelocity = newPlayer.getAngularVelocity();
        const quaternion = newPlayer.getRotQuaternion();
        const upDot = 1 - 2 * (
            quaternion.x * quaternion.x +
            quaternion.z * quaternion.z
        );
        const edgeLanding = awards.observeEdgeLanding({
            hasContact: !gameplayEvents.isAirborne(),
            upDot,
            linearSpeed: newPlayer.getSpeed(),
            angularSpeed: Math.hypot(
                angularVelocity.x,
                angularVelocity.y,
                angularVelocity.z
            ),
            timeSeconds: gameState.levelElapsedSeconds,
        });
        if (edgeLanding) {
            scoring.addEvent({
                type: 'edgeLanding',
                basePoints: edgeLanding.basePoints,
                timeSeconds: gameState.levelElapsedSeconds,
                varietyKey: 'edgeLanding',
            });
            notify(t('notifications.edgeLanding'), 'trick', edgeLanding.basePoints,
                `edgeLanding:${gameState.levelElapsedSeconds}`, 'edgeLanding');
        }
        const stableLanding = awards.observeStability({
            hasContact: !gameplayEvents.isAirborne(),
            linearSpeed: newPlayer.getSpeed(),
            angularSpeed: Math.hypot(
                angularVelocity.x,
                angularVelocity.y,
                angularVelocity.z
            ),
            timeSeconds: gameState.levelElapsedSeconds,
        });
        scoring.update(gameState.levelElapsedSeconds, {stableLanding});
        gameState.score = scoring.getState().bankedScore;
    }
    updateObjectiveArrow();
    updateRespawnMessage();
    updateNotificationsAndComboHud();
    debug.write(gameplayEvents, scoring, rotation, awards);
    hud.write();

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

    // Read contacts after every physics substep, not once per rendered
    // frame: stepSimulation runs up to 10 substeps, and a landing
    // impulse in an early substep is overwritten by resting contact
    // before the frame ends (this ate the spawn-drop impact on slower
    // frames). The callback must stay referenced for Ammo.
    physicsTickCallback = Ammo.addFunction(function() {
        detectCollisions(1 / 60);
    }, 'vif');
    physicsWorld.setInternalTickCallback(physicsTickCallback, null, false);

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
    const contactsByBlockId = new Map();

    for (let i = 0; i < dispatcher.getNumManifolds(); i++) {

        const manifold = dispatcher.getManifoldByIndexInternal(i);
        const body0 = manifold.getBody0();
        const body1 = manifold.getBody1();
        const userIndex0 = body0.getUserIndex();
        const userIndex1 = body1.getUserIndex();
        const playerIsBody0 = userIndex0 === newPlayer.getUserIndex();
        const playerIsBody1 = userIndex1 === newPlayer.getUserIndex();
        const blockUserIndex = playerIsBody0 ? userIndex1 :
            (playerIsBody1 ? userIndex0 : null);
        const runtimeBlock = blockUserIndex === null ? null :
            newGround.getRuntimeBlockByUserIndex(blockUserIndex);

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

            // Indestructible player: impacts do not damage the player.
            // Impact scoring is a later step.

            if (!runtimeBlock || point.getDistance() > 0.05) {
                continue;
            }

            // Ammo's normalWorldOnB points from body B towards body A.
            // Convert it to the block's outward normal, then into block-local
            // space so angled blocks still classify as top/side/bottom.
            const ammoNormal = point.get_m_normalWorldOnB();
            const blockIsBody1 = playerIsBody0;
            const outwardNormal = new THREE.Vector3(
                ammoNormal.x(),
                ammoNormal.y(),
                ammoNormal.z()
            );
            if (!blockIsBody1) {
                outwardNormal.multiplyScalar(-1);
            }
            const normalLocal = outwardNormal.clone().applyQuaternion(
                runtimeBlock.mesh.quaternion.clone().inverse()
            );
            const localPoint = blockIsBody1 ?
                point.get_m_localPointB() : point.get_m_localPointA();
            const worldPoint = blockIsBody1 ?
                point.get_m_positionWorldOnB() :
                point.get_m_positionWorldOnA();

            let contact = contactsByBlockId.get(runtimeBlock.id);
            if (!contact) {
                contact = {
                    blockId: runtimeBlock.id,
                    blockType: runtimeBlock.type,
                    points: [],
                    maxImpulse: 0,
                    totalImpulse: 0,
                    outwardNormalTotal: new THREE.Vector3(),
                    outwardNormalWeight: 0,
                };
                contactsByBlockId.set(runtimeBlock.id, contact);
            }

            contact.points.push({
                normalLocal: {
                    x: normalLocal.x,
                    y: normalLocal.y,
                    z: normalLocal.z,
                },
                localPoint: {
                    x: localPoint.x(),
                    y: localPoint.y(),
                    z: localPoint.z(),
                },
                worldPoint: {
                    x: worldPoint.x(),
                    y: worldPoint.y(),
                    z: worldPoint.z(),
                },
                impulse,
                distance: point.getDistance(),
            });
            contact.maxImpulse = Math.max(contact.maxImpulse, impulse);
            contact.totalImpulse += Math.max(0, impulse);
            const weight = 1 + Math.max(0, impulse);
            contact.outwardNormalTotal.addScaledVector(outwardNormal, weight);
            contact.outwardNormalWeight += weight;

        }
    }

    const contacts = [...contactsByBlockId.values()].map((contact) => {
        const outwardNormal = contact.outwardNormalWeight ?
            contact.outwardNormalTotal
                .divideScalar(contact.outwardNormalWeight)
                .normalize() :
            new THREE.Vector3();
        const velocity = preStepPlayerState ?
            preStepPlayerState.linearVelocity : {x: 0, y: 0, z: 0};
        return {
            blockId: contact.blockId,
            blockType: contact.blockType,
            points: contact.points,
            maxImpulse: contact.maxImpulse,
            totalImpulse: contact.totalImpulse,
            preStepLinearVelocity: velocity,
            preStepAngularVelocity: preStepPlayerState ?
                preStepPlayerState.angularVelocity : null,
            preStepSpeed: preStepPlayerState ? preStepPlayerState.speed : null,
            closingSpeed: -(
                (velocity.x * outwardNormal.x) +
                (velocity.y * outwardNormal.y) +
                (velocity.z * outwardNormal.z)
            ),
        };
    });

    gameplayEvents.observeContacts(contacts, eventContext());

};
