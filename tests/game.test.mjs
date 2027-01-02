import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

import {gameConfig} from '../public/js/gameConfig.js';
import {
    catalogue,
    completionMode,
    derivedLevelLabel,
    getLevelById,
    getLevelByNumber,
    levels,
    levelsByCategory,
    listLevels,
    tutorialTwo,
    tutorialThree,
    tutorialOne,
    tutorialFour,
    tutorialFive,
    levelOne,
    levelTwo,
    levelThree,
    levelFour,
    validateCatalogue,
    validateLevelDefinition,
    introScreensForLevel,
    spawnDropForLevel,
    hudElementsForLevel,
    visibleNotificationsForLevel,
} from '../public/js/levels.js';
import {
    createThrustState,
    horizontalVelocity,
    preservedHorizontalVelocity,
    regenerateThrust,
    scoreForCompletion,
    thrustDurationSeconds,
    thrustHeightGain,
    updateThrust,
} from '../public/js/playerMovement.js';
import {
    classifyFace,
    createGameplayEventTracker,
} from '../public/js/gameplayEvents.js';
import {createScoringState} from '../public/js/scoring.js';
import {buildLabel, environmentForHostname} from '../public/js/buildInfo.js';
import {createRotationTracker, rotationPoints} from '../public/js/rotation.js';
import {
    createNotificationPool,
    layoutNotifications
} from '../public/js/notifications.js';
import {createAwardTracker} from '../public/js/awards.js';
import {createCheckpointTracker} from '../public/js/checkpoints.js';
import {createRecordStore, validateLevel} from '../public/js/records.js';
import {createNewGround} from '../public/js/newGround.js';
import {createSkybox} from '../public/js/skybox.js';
import {createEnvironmentMapCache} from '../public/js/environmentMap.js';
import {
    createProgressionStore,
    isUnlocked,
    nextLevelId, unlockRequirement} from '../public/js/progression.js';
import {createAchievementStore} from '../public/js/achievements.js';
import {createSettingsStore} from '../public/js/settings.js';
import {moveFocus, transition} from '../public/js/frontendState.js';
import {strings, t} from '../public/js/strings.js';
import {readFileSync} from 'node:fs';

const require = createRequire(import.meta.url);
const AmmoFactory = require('../public/js/lib/ammo.js');

function edgeGap(a, b) {
    const dx = Math.max(0, Math.abs(a.x - b.x) - ((a.width + b.width) / 2));
    const dz = Math.max(0, Math.abs(a.z - b.z) - ((a.depth + b.depth) / 2));
    return Math.hypot(dx, dz);
}

test('new E1 is minimal and E2 keeps checkpoint and angles', () => {
    // New E1: start, three flat normal blocks, finish, no checkpoint.
    assert.deepEqual(levelOne.blocks.map((block) => block.type),
        ['start', 'normal', 'normal', 'normal', 'finish']);
    assert.ok(levelOne.blocks.every(
        (block) => !block.rotationX && !block.rotationZ));
    assert.equal(levelOne.environment, 'space');

    const count = (type) => levelTwo.blocks.filter((block) => block.type === type).length;
    assert.equal(count('start'), 1);
    assert.equal(count('checkpoint'), 1);
    assert.equal(count('finish'), 1);
    const angled = levelTwo.blocks.filter(
        (block) => block.rotationX || block.rotationZ
    );
    assert.ok(angled.length >= 5, 'expected several angled platform blocks');
    for (const type of ['start', 'checkpoint', 'finish']) {
        const block = levelTwo.blocks.find((candidate) => candidate.type === type);
        assert.equal(block.rotationX || 0, 0);
        assert.equal(block.rotationZ || 0, 0);
    }
});

test('thrust can cross every consecutive gap and height gain', () => {
    const {speed} = gameConfig.player.movement;
    const thrust = gameConfig.player.thrust;
    const duration = thrustDurationSeconds(thrust);
    const heightGainAvailable = thrustHeightGain(thrust);

    assert.ok(duration > 2, `thrust only lasts ${duration} seconds`);

    // Tutorials are exempt: their whole point is a gap/height that
    // needs repeated thrust taps (hover endurance), not one held
    // thrust. Sized by simulation instead (see levels.js).
    for (const level of catalogue.filter(
        (item) => item.category !== 'tutorial'))
    for (let i = 1; i < level.blocks.length; i++) {
        const previous = level.blocks[i - 1];
        const next = level.blocks[i];
        const heightGain = next.top - previous.top;

        assert.ok(
            heightGain < heightGainAvailable,
            `${level.id} block ${i + 1} is too high: gain ${heightGain}, ` +
                `thrust height ${heightGainAvailable}`
        );
        assert.ok(
            edgeGap(previous, next) < duration * speed,
            `${level.id} gap before block ${i + 1} is too wide for thrust`
        );
    }
});

test('thrust tap spends the activation cost for one velocity kick', () => {
    const thrust = {...gameConfig.player.thrust, mode: 'velocity'};
    const state = createThrustState(100);

    const tap = updateThrust(
        state, {held: true, upwardVelocity: -8}, 1 / 60, thrust
    );
    assert.equal(tap.thrusting, true);
    assert.equal(tap.upwardVelocity, thrust.upwardVelocity);
    assert.equal(state.meter, 100 - thrust.activationCost);

    const released = updateThrust(
        state, {held: false, upwardVelocity: 4}, 1 / 60, thrust
    );
    assert.equal(released.thrusting, false);
    assert.equal(released.upwardVelocity, 4);
    assert.equal(state.meter, 100 - thrust.activationCost);
});

test('six quick velocity taps spend the meter without stacking', () => {
    const thrust = {...gameConfig.player.thrust, mode: 'velocity'};
    const state = createThrustState(100);
    let upwardVelocity = -8;

    for (let tap = 0; tap < 6; tap++) {
        const result = updateThrust(
            state, {held: true, upwardVelocity}, 1 / 60, thrust
        );
        upwardVelocity = result.upwardVelocity;
        updateThrust(
            state, {held: false, upwardVelocity}, 1 / 60, thrust
        );
        // Gravity between taps, but still rising fast.
        upwardVelocity -= 0.2;
    }
    assert.equal(state.meter, 100 - 6 * thrust.activationCost);
    assert.ok(state.meter < thrust.activationCost);

    const seventh = updateThrust(
        state, {held: true, upwardVelocity: -8}, 1 / 60, thrust
    );
    assert.equal(seventh.thrusting, false);
    assert.equal(seventh.upwardVelocity, -8);
});

test('held thrust includes activation burn then drains to empty', () => {
    const thrust = gameConfig.player.thrust;
    const state = createThrustState(100);
    const dt = 1 / 60;
    let frames = 0;
    let result;
    do {
        result = updateThrust(
            state, {held: true, upwardVelocity: 0}, dt, thrust
        );
        frames++;
    } while (result.thrusting && frames < 1000);

    assert.equal(state.meter, 0);
    assert.ok(
        Math.abs((frames - 1) * dt - thrustDurationSeconds(thrust)) < 2 * dt,
        `held thrust lasted ${(frames - 1) * dt}s`
    );

    // Still held after emptying: no re-engagement without a fresh press.
    regenerateThrust(state, {grounded: false}, 10, thrust);
    const stillHeld = updateThrust(
        state, {held: true, upwardVelocity: -8}, dt, thrust
    );
    assert.equal(stillHeld.thrusting, false);
});

test('thrust cannot engage below activation cost or while rising fast', () => {
    const thrust = {...gameConfig.player.thrust, mode: 'velocity'};

    const low = createThrustState(thrust.activationCost - 1);
    const lowResult = updateThrust(
        low, {held: true, upwardVelocity: -8}, 1 / 60, thrust
    );
    assert.equal(lowResult.thrusting, false);
    assert.equal(low.meter, thrust.activationCost - 1);

    const rising = createThrustState(100);
    const risingResult = updateThrust(
        rising,
        {held: true, upwardVelocity: thrust.upwardVelocity + 3},
        1 / 60,
        thrust
    );
    assert.equal(risingResult.thrusting, false);
    assert.equal(rising.meter, 100);
});

test('thrust regenerates slowly in air and faster in contact', () => {
    const thrust = gameConfig.player.thrust;

    const air = createThrustState(0);
    regenerateThrust(air, {grounded: false}, 1, thrust);
    assert.equal(air.meter, thrust.airRegenRate);

    const contact = createThrustState(0);
    regenerateThrust(contact, {grounded: true}, 1, thrust);
    assert.equal(contact.meter, thrust.contactRegenRate);

    const engaged = createThrustState(50);
    updateThrust(engaged, {held: true, upwardVelocity: 0}, 0, thrust);
    const meterAfterActivation = engaged.meter;
    regenerateThrust(engaged, {grounded: true}, 1, thrust);
    assert.equal(engaged.meter, meterAfterActivation);
});

test('impulse thrust is default and stacks six taps', () => {
    assert.equal(gameConfig.player.thrust.mode, 'impulse');
    const thrust = {...gameConfig.player.thrust, mode: 'impulse'};
    const state = createThrustState(100);
    let upwardVelocity = -8;

    for (let tap = 0; tap < 6; tap++) {
        const result = updateThrust(
            state, {held: true, upwardVelocity}, 1 / 60, thrust
        );
        assert.equal(result.thrusting, true);
        upwardVelocity = result.upwardVelocity;
        updateThrust(
            state, {held: false, upwardVelocity}, 1 / 60, thrust
        );
        upwardVelocity -= 0.2;
    }
    assert.equal(state.meter, 100 - 6 * thrust.activationCost);
    assert.ok(
        upwardVelocity >= 20,
        `six impulse taps only reached ${upwardVelocity}`
    );

    const empty = updateThrust(
        state, {held: true, upwardVelocity: -8}, 1 / 60, thrust
    );
    assert.equal(empty.thrusting, false);
});

test('impulse hold sustains the velocity floor after activation', () => {
    const thrust = {...gameConfig.player.thrust, mode: 'impulse'};
    const state = createThrustState(100);
    const activation = updateThrust(
        state, {held: true, upwardVelocity: -8}, 1 / 60, thrust
    );
    assert.equal(
        activation.upwardVelocity,
        -8 + thrust.upwardVelocity
    );
    const held = updateThrust(
        state, {held: true, upwardVelocity: 0}, 1 / 60, thrust
    );
    assert.equal(held.upwardVelocity, thrust.upwardVelocity);
});

test('diagonal movement is normalised to the configured speed', () => {
    const velocity = horizontalVelocity(
        {left: 0, right: 1, forward: 1, back: 0, up: 0},
        gameConfig.player.movement.speed
    );

    assert.ok(Math.abs(Math.hypot(velocity.x, velocity.z) -
        gameConfig.player.movement.speed) < 0.001609);
    assert.ok(velocity.x > 0);
    assert.ok(velocity.z < 0);
});

test('analogue movement preserves magnitude below full speed', () => {
    const speed = gameConfig.player.movement.speed;
    const halfRight = horizontalVelocity(
        {left: 0, right: 0.5, forward: 0, back: 0, up: 0},
        speed
    );
    const diagonal = horizontalVelocity(
        {left: 0, right: 0.3, forward: 0.4, back: 0, up: 0},
        speed
    );

    assert.equal(halfRight.x, speed / 2);
    assert.equal(halfRight.z, 0);
    assert.ok(Math.abs(Math.hypot(diagonal.x, diagonal.z) - (speed / 2)) <
        0.001609);
});

test('speed preservation keeps excess speed, toggle restores cap', () => {
    const movement = {...gameConfig.player.movement};
    const target = {x: 0, z: -movement.speed};
    const fast = {x: 0, z: -15};
    const input = {hasInput: true, grounded: true, deltaTime: 1 / 60};
    // On: steering no longer snaps 15 down to the 7.5 cap.
    const kept = preservedHorizontalVelocity(
        fast, target, input, movement);
    assert.ok(-kept.z > 14.5 && -kept.z < 15);
    // Below the cap, identical to the old direct velocity set.
    assert.deepEqual(preservedHorizontalVelocity(
        {x: 1, z: -2}, target, input, movement), target);
    // Hands off grounded: only the excess bleeds away.
    const coast = preservedHorizontalVelocity(
        fast, {x: 0, z: 0},
        {hasInput: false, grounded: true, deltaTime: 1 / 60},
        movement);
    assert.ok(-coast.z > 14.5);
    // Off: legacy behaviour, snap to cap and hard grounded damping.
    const off = {...movement, overspeedPreservation: false};
    assert.deepEqual(preservedHorizontalVelocity(
        fast, target, input, off), target);
    const damped = preservedHorizontalVelocity(
        fast, {x: 0, z: 0},
        {hasInput: false, grounded: true, deltaTime: 1 / 60}, off);
    assert.ok(-damped.z < 14);
    // Slope/slippery surface drives the slab (T4 chute): hands-off
    // velocity is preserved below the cap so gravity can build
    // speed, and steering past the target blends instead of
    // snapping. Flat normal ground keeps the old damping.
    const slope = {hasInput: false, grounded: true,
        slippery: true, slopeDegrees: 24, deltaTime: 1 / 60};
    assert.deepEqual(preservedHorizontalVelocity(
        {x: 0, z: -3}, {x: 0, z: 0}, slope, movement),
        {x: 0, z: -3});
    const steered = preservedHorizontalVelocity(
        {x: 0, z: -9}, target,
        {...slope, hasInput: true}, movement);
    assert.ok(-steered.z > 8.5 && -steered.z < 9);
    const flatDamped = preservedHorizontalVelocity(
        {x: 0, z: -3}, {x: 0, z: 0},
        {hasInput: false, grounded: true, slopeDegrees: 0,
            deltaTime: 1 / 60}, movement);
    assert.ok(-flatDamped.z < 3);
    // Options toggle is player-facing and persisted.
    const frontend = readFileSync('public/js/frontend.js', 'utf8');
    const code = readFileSync('public/js/code.js', 'utf8');
    assert.ok(frontend.includes('toggleSpeedPreservation'));
    assert.ok(code.includes('block.settings.v1'));
});

test('completion time bonus rewards remaining time', () => {
    assert.equal(scoreForCompletion(30), 300);
    assert.equal(scoreForCompletion(1), 10);
    assert.equal(scoreForCompletion(0), 0);
});

test('bundled Ammo.js settles, thrusts and tips over an edge', async () => {
    // Ammo's module object is itself thenable, so awaiting it directly
    // makes Promise resolution try to adopt it forever. Wrap it first.
    const {Ammo} = await new Promise((resolve) => {
        AmmoFactory().then((ammo) => resolve({Ammo: ammo}));
    });
    const collisionConfiguration = new Ammo.btDefaultCollisionConfiguration();
    const dispatcher = new Ammo.btCollisionDispatcher(collisionConfiguration);
    const broadphase = new Ammo.btDbvtBroadphase();
    const solver = new Ammo.btSequentialImpulseConstraintSolver();
    const world = new Ammo.btDiscreteDynamicsWorld(
        dispatcher,
        broadphase,
        solver,
        collisionConfiguration
    );
    world.setGravity(new Ammo.btVector3(0, gameConfig.physics.gravity, 0));

    function addBox({x, y, z, width, height, depth, mass}) {
        const transform = new Ammo.btTransform();
        transform.setIdentity();
        transform.setOrigin(new Ammo.btVector3(x, y, z));
        const motionState = new Ammo.btDefaultMotionState(transform);
        const shape = new Ammo.btBoxShape(
            new Ammo.btVector3(width / 2, height / 2, depth / 2)
        );
        const inertia = new Ammo.btVector3(0, 0, 0);
        shape.calculateLocalInertia(mass, inertia);
        const body = new Ammo.btRigidBody(
            new Ammo.btRigidBodyConstructionInfo(mass, motionState, shape, inertia)
        );
        world.addRigidBody(body);
        return body;
    }

    addBox({x: 0, y: -1, z: 0, width: 9, height: 2, depth: 9, mass: 0});
    const player = addBox({
        x: 0,
        y: 2,
        z: 0,
        width: gameConfig.player.dimensions.width,
        height: gameConfig.player.dimensions.height,
        depth: gameConfig.player.dimensions.length,
        mass: gameConfig.player.physics.mass,
    });
    player.setActivationState(4);
    player.setAngularFactor(new Ammo.btVector3(1, 1, 1));
    player.setDamping(0.02, 0.12);

    const transform = new Ammo.btTransform();
    const playerY = () => {
        player.getMotionState().getWorldTransform(transform);
        return transform.getOrigin().y();
    };

    for (let i = 0; i < 180; i++) {
        world.stepSimulation(1 / 60, 10);
    }

    assert.ok(Math.abs(playerY() - 0.5) < 0.08, `settled at y=${playerY()}`);

    let highestY = playerY();
    for (let i = 0; i < 60; i++) {
        const velocity = player.getLinearVelocity();
        player.setLinearVelocity(new Ammo.btVector3(
            velocity.x(),
            gameConfig.player.thrust.upwardVelocity,
            velocity.z()
        ));
        world.stepSimulation(1 / 60, 10);
        highestY = Math.max(highestY, playerY());
    }

    assert.ok(highestY > 4.5, `thrust only reached y=${highestY}`);

    // Put the centre of gravity beyond the platform edge. With angular
    // movement enabled, gravity should tip the slab rather than leaving it
    // floating horizontally.
    const edgeTransform = new Ammo.btTransform();
    edgeTransform.setIdentity();
    edgeTransform.setOrigin(new Ammo.btVector3(5.2, 0.6, 0));
    player.setWorldTransform(edgeTransform);
    player.getMotionState().setWorldTransform(edgeTransform);
    player.setLinearVelocity(new Ammo.btVector3(0, 0, 0));
    player.setAngularVelocity(new Ammo.btVector3(0, 0, 0));
    player.activate(true);

    for (let i = 0; i < 120; i++) {
        world.stepSimulation(1 / 60, 10);
    }

    player.getMotionState().getWorldTransform(transform);
    const rotation = transform.getRotation();
    const tipAmount = Math.abs(rotation.z());
    assert.ok(
        tipAmount > 0.15 || playerY() < 0,
        `player did not tip: quaternion z=${rotation.z()}, y=${playerY()}`
    );
});


test('level blocks have stable unique IDs for gameplay events', () => {
    for (const level of catalogue) {
        const ids = level.blocks.map((block) => block.id);
        assert.ok(ids.every(Boolean), level.id);
        assert.equal(new Set(ids).size, ids.length, level.id);
        assert.equal(ids[0], 'start', level.id);
        assert.equal(ids.at(-1), 'finish', level.id);
    }
    assert.ok(levelTwo.blocks.some((block) => block.id === 'checkpoint-1'));
});

test('face classification distinguishes top, side, bottom and ambiguity', () => {
    assert.equal(classifyFace({x: 0, y: 1, z: 0}).face, 'top');
    assert.equal(classifyFace({x: 0, y: -1, z: 0}).face, 'bottom');
    assert.equal(classifyFace({x: 1, y: 0, z: 0}).face, 'side+x');
    assert.equal(classifyFace({x: 0, y: 0, z: -1}).category, 'side');

    const edge = classifyFace({x: Math.SQRT1_2, y: Math.SQRT1_2, z: 0});
    assert.equal(edge.clear, false);
    assert.ok(edge.confidence < 0.8);
});

test('gameplay tracker emits contact, landing, impact and separation once', () => {
    const tracker = createGameplayEventTracker({impactMinImpulse: 250});
    const contact = {
        blockId: 'normal-1',
        blockType: 'normal',
        points: [{
            normalLocal: {x: 0, y: 1, z: 0},
            localPoint: {x: 0, y: 1, z: 0},
            worldPoint: {x: 0, y: 0, z: 0},
            impulse: 300,
            distance: 0,
        }],
        maxImpulse: 300,
        totalImpulse: 300,
        preStepLinearVelocity: {x: 0, y: -5, z: 0},
        preStepAngularVelocity: {x: 0, y: 0, z: 0},
        preStepSpeed: 5,
        closingSpeed: 5,
    };

    const first = tracker.observeContacts([contact], {timeSeconds: 1, frame: 10});
    assert.deepEqual(first.map((event) => event.type), [
        'blockFaceContact',
        'topSurfaceContact',
        'landed',
        'impact',
    ]);
    assert.equal(first[0].blockId, 'normal-1');
    assert.equal(first[0].face, 'top');
    assert.equal(first[0].preStepSpeed, 5);
    assert.equal(tracker.isAirborne(), false);

    const repeated = tracker.observeContacts([contact], {timeSeconds: 1.1, frame: 11});
    assert.deepEqual(repeated, []);

    const separated = tracker.observeContacts([], {timeSeconds: 1.2, frame: 12});
    assert.deepEqual(separated.map((event) => event.type), ['blockSeparated']);
    assert.equal(tracker.isAirborne(), true);
});

test('gameplay tracker emits a newly revealed face without separation', () => {
    const tracker = createGameplayEventTracker();
    const makeContact = (normalLocal) => ({
        blockId: 'normal-1',
        blockType: 'normal',
        points: [{normalLocal, impulse: 1, distance: 0}],
        maxImpulse: 1,
        totalImpulse: 1,
    });

    tracker.observeContacts([makeContact({x: 0, y: 1, z: 0})]);
    const rolled = tracker.observeContacts([
        makeContact({x: 1, y: 0, z: 0}),
    ]);

    assert.deepEqual(rolled.map((event) => event.type), ['blockFaceContact']);
    assert.equal(rolled[0].face, 'side+x');
    assert.deepEqual(
        tracker.getActiveContacts()[0].faces.sort(),
        ['side+x', 'top']
    );
});


test('scoring combo banks multiplied base points on window expiry', () => {
    const scoring = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    scoring.addEvent({type: 'rotation', basePoints: 200, timeSeconds: 1});
    scoring.addEvent({
        type: 'faceContact',
        basePoints: 250,
        timeSeconds: 1.4,
        blockId: 'normal-1',
        face: 'side+x',
    });
    let state = scoring.getState(1.5);
    assert.equal(state.bankedScore, 0);
    assert.equal(state.unbankedBasePoints, 450);
    assert.equal(state.unbankedPotentialPoints, 900);
    assert.equal(state.multiplier, 2);
    assert.equal(state.comboActionCount, 2);

    assert.equal(scoring.update(1.99), null);
    const banked = scoring.update(2.0);
    assert.equal(banked.reason, 'comboWindowExpired');
    assert.equal(banked.bankedPoints, 900);
    state = scoring.getState(2.0);
    assert.equal(state.bankedScore, 900);
    assert.equal(state.comboActive, false);
    assert.equal(state.bestBankedComboPoints, 900);
    assert.equal(state.highestBankedMultiplier, 2);
    assert.equal(state.highestBankedComboActions, 2);
});

test('scoring stable landing banks before combo window expiry', () => {
    const scoring = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    scoring.addEvent({type: 'impact', basePoints: 300, timeSeconds: 5});
    assert.equal(scoring.update(5.2, {stillSeconds: 0.29}), null);
    const banked = scoring.update(5.3, {stillSeconds: 0.3});
    assert.equal(banked.reason, 'stableLanding');
    assert.equal(scoring.getState().bankedScore, 300);
});

test('scoring fall breaks combo and applies larger fall penalty', () => {
    const scoring = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    scoring.addEvent({type: 'rotation', basePoints: 20000, timeSeconds: 1});
    scoring.update(1.6);
    assert.equal(scoring.getState().bankedScore, 20000);
    scoring.addEvent({type: 'checkpoint', basePoints: 500, timeSeconds: 2});
    const fall = scoring.applyFall(2.1);
    assert.equal(fall.brokenCombo.lostBasePoints, 500);
    assert.equal(fall.penalty, 2000);
    assert.equal(scoring.getState().bankedScore, 18000);

    const lowScoring = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    const lowFall = lowScoring.applyFall(1);
    assert.equal(lowFall.penalty, 1000);
    assert.equal(lowScoring.getState().bankedScore, -1000);

    // Tutorials: percent and minimum both zero means no penalty at all.
    const tutorialScoring = createScoringState({
        ...gameConfig.scoring,
        fallPenaltyPercent: 0,
        fallPenaltyMinimum: 0,
    });
    assert.equal(tutorialScoring.applyFall(1).penalty, 0);
    assert.equal(tutorialScoring.getState().bankedScore, 0);
});

test('scoring finalisation distinguishes trick expiry and goal completion', () => {
    const trick = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    trick.addEvent({type: 'rotation', basePoints: 400, timeSeconds: 1});
    trick.update(1.6);
    trick.addEvent({type: 'impact', basePoints: 900, timeSeconds: 10});
    const trickResult = trick.finalise({mode: 'trick', timeSeconds: 75});
    assert.equal(trickResult.counts, true);
    assert.equal(trickResult.finalScore, 400);
    assert.equal(trickResult.brokenCombo.reason, 'trickTimerExpired');

    const goal = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    goal.addEvent({type: 'checkpoint', basePoints: 500, timeSeconds: 20});
    goal.addEvent({type: 'rotation', basePoints: 200, timeSeconds: 20.4});
    const goalResult = goal.finalise({
        mode: 'goal',
        successful: true,
        timeSeconds: 20.5,
        finalBreakdownPoints: 1000,
    });
    assert.equal(goalResult.bankedCombo.bankedPoints, 1400);
    assert.equal(goalResult.finalScore, 2400);

    const failedGoal = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    failedGoal.addEvent({type: 'rotation', basePoints: 200, timeSeconds: 1});
    const failedResult = failedGoal.finalise({
        mode: 'goal',
        successful: false,
        reason: 'earlyFinalCheckpoint',
        timeSeconds: 2,
    });
    assert.equal(failedResult.counts, false);
    assert.equal(failedResult.finalScore, null);
});

test('scoring variety hooks and passive events do not inflate multiplier', () => {
    const scoring = createScoringState({
        ...gameConfig.scoring,
        varietyBonusPerDistinctType: 50,
        repeatEventFactor: 0.5,
    });
    scoring.addEvent({type: 'impact', basePoints: 100, timeSeconds: 1});
    scoring.addEvent({type: 'impact', basePoints: 100, timeSeconds: 1.2});
    scoring.addEvent({
        type: 'faceContact',
        basePoints: 100,
        timeSeconds: 1.4,
        blockId: 'normal-1',
        face: 'top',
        countsForMultiplier: false,
    });
    const state = scoring.getState(1.4);
    assert.equal(state.unbankedBasePoints, 300);
    assert.equal(state.comboActionCount, 3);
    assert.equal(state.multiplier, 2);
    assert.equal(state.distinctVarietyCount, 2);
});

test('scoring event after expiry banks previous combo first', () => {
    const scoring = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    scoring.addEvent({type: 'rotation', basePoints: 100, timeSeconds: 1});
    const result = scoring.addEvent({
        type: 'impact',
        basePoints: 200,
        timeSeconds: 2,
    });
    assert.equal(result.bankedPreviousCombo.bankedPoints, 100);
    assert.equal(result.state.bankedScore, 100);
    assert.equal(result.state.unbankedBasePoints, 200);
    assert.equal(result.state.multiplier, 1);
});


test('build label identifies environment for v0.5', () => {
    assert.equal(
        environmentForHostname('development.block-8mx.pages.dev').name,
        'development'
    );
    assert.equal(
        environmentForHostname('block-8mx.pages.dev').shortName,
        'PROD'
    );
    assert.equal(environmentForHostname('localhost').name, 'local');

    const label = buildLabel(
        gameConfig.build,
        'development.block-8mx.pages.dev'
    );
    assert.equal(label.badgeText, 'DEV · 2 Jan 17:30 · v0.5');
    assert.equal(label.buildId, '0.5.0+dev.20270102.1730.v05');
    assert.ok(label.detailLines.includes('Base release: v0.5'));

    // Every module import carries the build stamp as a cache-busting
    // query, so a deploy cannot be served as a mix of old and new
    // modules (new badge, old logic). Bump the stamp with the badge.
    const stamp = `?v=${gameConfig.build.dateCompact}-` +
        `${gameConfig.build.timeCompact}`;
    const jsFiles = [
        'code.js', 'cssSetup.js', 'debug.js', 'environmentMap.js',
        'eventHandlers.js', 'frontend.js', 'gameCamera.js',
        'htmlSetup.js', 'hud.js', 'keyPresses.js', 'loadingScreen.js',
        'newGround.js', 'newPlayer.js', 'records.js', 'skybox.js',
    ];
    for (const file of jsFiles) {
        const source = readFileSync(
            new URL(`../public/js/${file}`, import.meta.url), 'utf8');
        for (const match of source.matchAll(/from '(\.\/[^']+)'/g)) {
            assert.ok(match[1].endsWith(stamp),
                `${file} import ${match[1]} lacks build stamp ${stamp}`);
        }
    }
    const index = readFileSync(
        new URL('../public/index.html', import.meta.url), 'utf8');
    assert.ok(index.includes(`./js/code.js${stamp}`));
    assert.ok(index.includes(`/css/game.css${stamp}`));
});


function quaternionAroundAxis(axis, degrees) {
    const half = degrees * Math.PI / 360;
    const sin = Math.sin(half);
    return {
        x: axis.x * sin,
        y: axis.y * sin,
        z: axis.z * sin,
        w: Math.cos(half),
    };
}

test('rotation tracker counts completed rotations regardless of axis', () => {
    const tracker = createRotationTracker();
    const axis = {x: 1, y: 0, z: 0};
    tracker.observe(quaternionAroundAxis(axis, 0), true);
    for (let degrees = 30; degrees <= 720; degrees += 30) {
        tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    assert.equal(tracker.getState().pendingRotations, 2);
    assert.equal(tracker.getState().pendingBasePoints, 250);
    assert.equal(rotationPoints(3, 100, 50), 450);
    assert.deepEqual(tracker.consume('topSurfaceContact'), {
        type: 'rotationSequence',
        reason: 'topSurfaceContact',
        count: 2,
        basePoints: 250,
    });
    assert.equal(tracker.getState().pendingRotations, 0);
});

test('rotation reversal and contact do not farm pending rotations', () => {
    const tracker = createRotationTracker();
    const axis = {x: 0, y: 0, z: 1};
    tracker.observe(quaternionAroundAxis(axis, 0), true);
    for (let degrees = 30; degrees <= 180; degrees += 30) {
        tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    for (let degrees = 150; degrees >= 0; degrees -= 30) {
        tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    assert.equal(tracker.getState().pendingRotations, 0);
    assert.ok(tracker.getState().accumulatedDegrees < 1);

    for (let degrees = 30; degrees <= 360; degrees += 30) {
        tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    assert.equal(tracker.getState().pendingRotations, 1);
    tracker.observe(quaternionAroundAxis(axis, 360), false);
    assert.equal(tracker.getState().pendingRotations, 1);
    assert.equal(tracker.discard(), 1);
    assert.equal(tracker.getState().pendingRotations, 0);
});


test('notification pool merges repeats, caps visible and expires', () => {
    const pool = createNotificationPool({
        maxVisible: 2,
        mergeWindowSeconds: 0.8,
        lifetimeSeconds: 1.6,
    });
    pool.add({key: 'impact', label: 'Impact', points: 100, timeSeconds: 0});
    const merged = pool.add({
        key: 'impact', label: 'Impact', points: 150, timeSeconds: 0.5,
    });
    assert.equal(merged.text, 'Impact x2 +250');
    pool.add({key: 'a', label: 'A', timeSeconds: 0.6});
    pool.add({key: 'b', label: 'B', timeSeconds: 0.7});
    assert.equal(pool.update(0.7).length, 2);
    assert.equal(pool.update(3).length, 0);
});


test('face awards are normal-block only, once per face, all-six recorded', () => {
    const awards = createAwardTracker();
    assert.equal(awards.recordFaceContact({
        blockId: 'start', blockType: 'start', face: 'top', clear: true,
    }), null);
    const faces = ['top', 'side+x', 'side-x', 'side+z', 'side-z', 'bottom'];
    const results = faces.map((face) => awards.recordFaceContact({
        blockId: 'normal-1', blockType: 'normal', face, clear: true,
    }));
    assert.deepEqual(results.map((item) => item.basePoints),
        [100, 250, 250, 250, 250, 1000]);
    assert.equal(results[5].completedAllSix, true);
    assert.equal(awards.recordFaceContact({
        blockId: 'normal-1', blockType: 'normal', face: 'top', clear: true,
    }), null);
    assert.equal(awards.getState().facesTouched, 6);
    assert.equal(awards.getState().allSixFacesBonusTotal, 1000);
    assert.equal(awards.getState().allSixBlocks, 1);
});

test('all-blocks face mode excludes only start checkpoint finish', () => {
    const awards = createAwardTracker({faceTouchMode: 'all'});
    for (const blockType of ['normal', 'step', 'narrow', 'slippery', 'bouncy']) {
        const award = awards.recordFaceContact({
            blockId: `${blockType}-1`, blockType, face: 'top', clear: true,
        });
        assert.equal(award.basePoints, 100, blockType);
    }
    for (const blockType of ['start', 'checkpoint', 'finish']) {
        assert.equal(awards.recordFaceContact({
            blockId: blockType, blockType, face: 'top', clear: true,
        }), null, blockType);
    }
    assert.equal(awards.getState().facesTouched, 5);

    // Switching back to normal mode restores the old eligibility.
    awards.updateOptions({faceTouchMode: 'normal'});
    assert.equal(awards.recordFaceContact({
        blockId: 'step-9', blockType: 'step', face: 'side+x', clear: true,
    }), null);
});

test('impact awards are uncapped above threshold and stable landing waits', () => {
    const awards = createAwardTracker();
    assert.equal(awards.impactAward({maxImpulse: 749}), null);
    assert.equal(awards.impactAward({maxImpulse: 1750}).basePoints, 500);
    assert.equal(awards.impactAward({maxImpulse: 10750}).basePoints, 5000);
    // Flat landings spread impulse across contact points: the award
    // uses total impulse, so the spawn drop (max ~300, total ~1033
    // measured headlessly) scores, while a gentle drop (total ~617)
    // stays below threshold.
    assert.equal(awards.impactAward({maxImpulse: 178, totalImpulse: 617}), null);
    assert.equal(
        awards.impactAward({maxImpulse: 299, totalImpulse: 1033}).basePoints,
        142
    );
    const still = {
        hasContact: true, linearSpeed: 0.1, angularSpeed: 0.1,
    };
    assert.equal(awards.observeStability({...still, timeSeconds: 1}), false);
    assert.equal(awards.observeStability({...still, timeSeconds: 1.29}), false);
    assert.equal(awards.observeStability({...still, timeSeconds: 1.3}), true);
    assert.equal(awards.observeStability({...still, timeSeconds: 1.6}), false);
});


test('all notification kinds at same origin are spaced apart', () => {
    const pool = createNotificationPool({maxVisible: 6});
    const kinds = ['trick', 'banked', 'broken', 'trickLost', 'penalty', 'info'];
    kinds.forEach((kind, index) => {
        pool.add({
            key: `${kind}:${index}`,
            label: kind,
            kind,
            points: 100,
            x: 0.5,
            y: 0.5,
            timeSeconds: index * 0.01,
        });
    });
    const laidOut = layoutNotifications(pool.update(0.1), 1280, 720);
    assert.equal(laidOut.length, kinds.length);
    for (let i = 1; i < laidOut.length; i++) {
        assert.ok(
            laidOut[i].topPixels - laidOut[i - 1].topPixels >= 27,
            `${laidOut[i].kind} overlaps ${laidOut[i - 1].kind}`
        );
    }
});


test('edge landing awards 2500 once when balanced on an edge', () => {
    const awards = createAwardTracker(gameConfig.awards);
    const edge = {
        hasContact: true,
        upDot: Math.SQRT1_2,
        linearSpeed: 0.2,
        angularSpeed: 0.2,
    };
    assert.equal(awards.observeEdgeLanding({...edge, timeSeconds: 1}), null);
    assert.deepEqual(
        awards.observeEdgeLanding({...edge, timeSeconds: 1.15}),
        {type: 'edgeLanding', basePoints: 2500, upDot: Math.SQRT1_2}
    );
    assert.equal(awards.observeEdgeLanding({...edge, timeSeconds: 1.4}), null);
    assert.equal(awards.observeEdgeLanding({
        ...edge, upDot: 1, timeSeconds: 1.5,
    }), null);
});

test('Ammo drop onto an edge registers an edge landing', async () => {
    const {Ammo} = await new Promise((resolve) => {
        AmmoFactory().then((ammo) => resolve({Ammo: ammo}));
    });
    const collisionConfiguration = new Ammo.btDefaultCollisionConfiguration();
    const dispatcher = new Ammo.btCollisionDispatcher(collisionConfiguration);
    const broadphase = new Ammo.btDbvtBroadphase();
    const solver = new Ammo.btSequentialImpulseConstraintSolver();
    const world = new Ammo.btDiscreteDynamicsWorld(
        dispatcher, broadphase, solver, collisionConfiguration
    );
    world.setGravity(new Ammo.btVector3(0, gameConfig.physics.gravity, 0));

    function addBox({x, y, z, width, height, depth, mass, rotationZDegrees = 0}) {
        const transform = new Ammo.btTransform();
        transform.setIdentity();
        transform.setOrigin(new Ammo.btVector3(x, y, z));
        const half = rotationZDegrees * Math.PI / 360;
        transform.setRotation(new Ammo.btQuaternion(
            0, 0, Math.sin(half), Math.cos(half)
        ));
        const motionState = new Ammo.btDefaultMotionState(transform);
        const shape = new Ammo.btBoxShape(
            new Ammo.btVector3(width / 2, height / 2, depth / 2)
        );
        const inertia = new Ammo.btVector3(0, 0, 0);
        shape.calculateLocalInertia(mass, inertia);
        const body = new Ammo.btRigidBody(
            new Ammo.btRigidBodyConstructionInfo(mass, motionState, shape, inertia)
        );
        world.addRigidBody(body);
        return body;
    }

    addBox({x: 0, y: -1, z: 0, width: 12, height: 2, depth: 12, mass: 0});
    const player = addBox({
        x: 0, y: 1.6, z: 0,
        width: gameConfig.player.dimensions.width,
        height: gameConfig.player.dimensions.height,
        depth: gameConfig.player.dimensions.length,
        mass: gameConfig.player.physics.mass,
        rotationZDegrees: 45,
    });
    player.setActivationState(4);
    player.setFriction(gameConfig.player.physics.friction);
    player.setRollingFriction(gameConfig.player.physics.rollingFriction);
    player.setRestitution(0.85);
    player.setDamping(0.02, 0.12);

    const awards = createAwardTracker(gameConfig.awards);
    const transform = new Ammo.btTransform();
    let edgeAward = null;
    for (let frame = 0; frame < 240 && !edgeAward; frame++) {
        world.stepSimulation(1 / 60, 10);
        player.getMotionState().getWorldTransform(transform);
        const origin = transform.getOrigin();
        const rotation = transform.getRotation();
        const linear = player.getLinearVelocity();
        const angular = player.getAngularVelocity();
        edgeAward = awards.observeEdgeLanding({
            // Platform top is y=0; edge-balanced centre sits above it.
            hasContact: origin.y() < 1.7,
            upDot: 1 - 2 * (rotation.x() ** 2 + rotation.z() ** 2),
            linearSpeed: Math.hypot(linear.x(), linear.y(), linear.z()),
            angularSpeed: Math.hypot(angular.x(), angular.y(), angular.z()),
            timeSeconds: frame / 60,
        });
    }
    assert.ok(edgeAward, 'edge drop did not register an edge landing');
    assert.equal(edgeAward.basePoints, 2500);
});


test('checkpoints are any-order, once-only and score bonuses', () => {
    const level = {blocks: [
        {id: 'checkpoint-1', x: 0, z: 0, width: 6, depth: 6, top: 0, type: 'checkpoint'},
        {id: 'checkpoint-2', x: 20, z: 0, width: 6, depth: 6, top: 0, type: 'checkpoint'},
        {id: 'finish', x: 40, z: 0, width: 6, depth: 6, top: 0, type: 'finish'},
    ]};
    const tracker = createCheckpointTracker(level, {
        ...gameConfig.checkpoints, tileThickness: 2,
    });
    // Fly through checkpoint-2 first, fast and high.
    const first = tracker.observeSegment(
        {x: 15, y: 4, z: 0}, {x: 25, y: 4, z: 0}, {overallSpeed: 10}
    );
    assert.equal(first.length, 1);
    assert.equal(first[0].checkpointId, 'checkpoint-2');
    assert.equal(first[0].speedBonus, 500);
    // Contributions reconcile to the notified total (Bill,
    // 2 Jan 2027: notification shows only Checkpoint x/y +NNN,
    // the tutorial completion message breaks it down).
    // No base value (Bill, 2 Jan 2027): height/speed/spin only.
    assert.equal(first[0].heightBonus + first[0].speedBonus +
        first[0].spinBonus, first[0].basePoints);
    // Height is vertical only: centre 4 above the checkpoint top
    // at 100/unit (Bill, 2 Jan 2027), however far horizontally
    // from its centre.
    assert.equal(first[0].height, 4);
    assert.equal(first[0].heightBonus, 400);
    assert.equal(gameConfig.checkpoints.basePoints, undefined);
    assert.equal(tracker.getState().respawnCheckpointId, 'checkpoint-2');
    // Once only.
    assert.equal(tracker.observeSegment(
        {x: 15, y: 4, z: 0}, {x: 25, y: 4, z: 0}, {overallSpeed: 10}
    ).length, 0);
    const second = tracker.observeSegment(
        {x: -5, y: 1, z: 0}, {x: 5, y: 1, z: 0}, {overallSpeed: 2}
    );
    assert.equal(second[0].visitedCount, 2);
    // Flying through the goal no longer completes (Bill, 29 Dec
    // 2026): whole slab inside the four edges, landed, stationary.
    assert.equal(tracker.observeSegment(
        {x: 35, y: 1, z: 0}, {x: 40, y: 0.5, z: 0},
        {overallSpeed: 2, hasContact: true,
         playerHalfExtents: {x: 1.5, y: 0.5, z: 1.5},
         playerQuaternion: {x: 0, y: 0, z: 0, w: 1}}
    ).length, 0);
    const final = tracker.observeSegment(
        {x: 40, y: 0.5, z: 0}, {x: 40, y: 0.5, z: 0},
        {overallSpeed: 0, angularSpeed: 0, hasContact: true,
         playerHalfExtents: {x: 1.5, y: 0.5, z: 1.5},
         playerQuaternion: {x: 0, y: 0, z: 0, w: 1}}
    );
    assert.equal(final[0].type, 'finalCheckpoint');
});

test('early final terminates with missing checkpoints', () => {
    const tracker = createCheckpointTracker(levelTwo, {
        ...gameConfig.checkpoints,
        tileThickness: gameConfig.tile.thickness,
    });
    const finish = levelTwo.blocks.at(-1);
    // Passing through with checkpoints missing no longer terminates;
    // settling on the goal does.
    assert.equal(tracker.observeSegment(
        {x: finish.x, y: finish.top + 1, z: finish.z + 8},
        {x: finish.x, y: finish.top + 1, z: finish.z - 8},
        {overallSpeed: 5}
    ).length, 0);
    const results = tracker.observeSegment(
        {x: finish.x, y: finish.top + 0.5, z: finish.z},
        {x: finish.x, y: finish.top + 0.5, z: finish.z},
        {overallSpeed: 0, angularSpeed: 0, hasContact: true,
         playerHalfExtents: {x: 1.5, y: 0.5, z: 1.5},
         playerQuaternion: {x: 0, y: 0, z: 0, w: 1}}
    );
    assert.equal(results[0].type, 'earlyFinal');
    assert.deepEqual(results[0].missingCheckpointIds, ['checkpoint-1']);
    assert.equal(tracker.getState().terminatedEarly, true);
});


test('level validation defaults mode version and fall penalty', () => {
    assert.deepEqual(
        (({mode, version, timeLimitSeconds, fallPenaltyPercent}) =>
            ({mode, version, timeLimitSeconds, fallPenaltyPercent}))(
            validateLevel({})),
        {mode: 'goal', version: 1, timeLimitSeconds: 75,
            fallPenaltyPercent: 10}
    );
    assert.equal(validateLevel({mode: 'trick', version: 2}).mode, 'trick');
    assert.equal(levelOne.mode, undefined);
    assert.equal(completionMode(levelOne), 'goal');
    assert.equal(validateLevel(levelOne).mode, 'goal');
    assert.equal(levelTwo.version, 4);
    assert.equal(levelTwo.faceTouches, 'all');
    assert.ok(levelTwo.blocks.every((block) =>
        ['start', 'checkpoint', 'finish', 'normal'].includes(block.type)));
    assert.ok(levelTwo.blocks.some((block) =>
        Math.abs(block.rotationX || block.rotationZ || 0) >= 45));
    // A null timer (tutorial structure) must not gain a default timer.
    assert.equal(validateLevel({
        category: 'tutorial',
        timeLimitSeconds: null,
        completion: {
            requiresGoal: true, minimumScore: null, minimumCombo: null,
            requiredEvents: ['example-event'],
        },
    }).timeLimitSeconds, null);
});

test('level catalogue identifies shifted E1 E2 E3 with criteria', () => {
    assert.deepEqual(validateCatalogue(), []);
    assert.deepEqual(validateLevelDefinition(levelOne), []);
    assert.equal(levelOne.id, 'E1');
    assert.equal(levelOne.number, 3);
    assert.equal(levelOne.category, 'easy');
    assert.equal(levelOne.difficulty, 'easy');
    assert.deepEqual(levelOne.completion, {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: [],
    });
    assert.equal(derivedLevelLabel(levelOne), 'goal');
    assert.equal(getLevelById('E1'), levelOne);
    assert.equal(getLevelById('e1'), levelOne);
    assert.equal(getLevelByNumber(3), levelOne);
    assert.equal(getLevelById('E2'), levelTwo);
    assert.equal(getLevelByNumber(1), levelTwo);
    assert.equal(getLevelById('E3'), levelThree);
    assert.equal(getLevelByNumber(2), levelThree);
    assert.equal(levelThree.environment, 'wood');
    assert.notEqual(levelTwo.environment, levelOne.environment);
    assert.equal(getLevelById('E4'), levelFour);
    assert.equal(levelFour.environment, 'acid');
    assert.equal(levelFour.blocks.filter((b) => b.motion).length, 3);
    // Spinner turns on a horizontal axis across the level (Bill,
    // 28 Dec 2026), not the original vertical turntable axis.
    assert.ok(levelFour.blocks.some((b) => b.motion && b.motion.spin === 'x'));
    assert.ok(!levelFour.blocks.some((b) => b.motion && b.motion.spin === 'y'));
    assert.equal(levelFour.version, 2);
    assert.ok(validateLevelDefinition({...levelFour, blocks: levelFour.blocks.map(
        (b) => b.motion ? {...b, motion: {axis: 'q'}} : b)}).length > 0);
    assert.equal(getLevelById('E5'), null);
    assert.equal(levels.getLevel(99), null);
    assert.deepEqual(listLevels(), catalogue);
    assert.deepEqual(levelsByCategory(), {
        tutorial: [tutorialOne, tutorialTwo, tutorialThree, tutorialFour, tutorialFive],
        easy: [levelOne, levelTwo, levelThree, levelFour],
        medium: [], hard: [],
    });
    // Tutorials: across first, then up; start and goal only, no timer,
    // no fall penalty (Bill, 28 Dec 2026).
    assert.equal(tutorialOne.id, 'T1');
    assert.equal(tutorialOne.name, 'Goal Placement');
    assert.equal(tutorialTwo.id, 'T2');
    assert.equal(tutorialTwo.name, 'Thrusting Across');
    assert.equal(tutorialThree.id, 'T3');
    assert.equal(tutorialThree.name, 'Thrusting Up');
    for (const tutorial of [tutorialTwo, tutorialThree]) {
        assert.equal(tutorial.category, 'tutorial');
        assert.equal(tutorial.timeLimitSeconds, null);
        assert.equal(tutorial.fallPenaltyPercent, 0);
        assert.equal(tutorial.fallPenaltyMinimum, 0);
        assert.deepEqual(
            tutorial.blocks.map((block) => block.type),
            ['start', 'finish']
        );
        assert.equal(derivedLevelLabel(tutorial), 'tutorial');
    }
    assert.equal(getLevelById('T1'), tutorialOne);
    assert.equal(getLevelById('T2'), tutorialTwo);
    assert.equal(levels.eMapNameForLevel('E1'), 'space');
    assert.equal(levels.eMapNameForLevel(1), 'arid');
    assert.equal(levels.eMapFormatForLevel(levelOne), 'png');
    assert.equal(levels.eMapNameForLevel('M1'), null);
    for (const level of catalogue)
    for (const key of [level.descriptionKey, level.objectiveKey,
        level.introKey]) {
        assert.notEqual(t(key), key, `missing string for ${key}`);
    }
});

test('intro screens gate the start, T1 staged controls/thrust/objective', () => {
    // T1: four screens, device-specific controls/thrust wording so
    // no string mixes desktop and mobile references (Bill, 29 Dec).
    // First card is Controls: one movement sentence, one thrust
    // sentence. The thrust material is split across two cards
    // (tap/hold, then the meter) — combined it was too much
    // information (Bill, 29 Dec 2026).
    // Controls taught on T1 Goal Placement (renumbered 1 Jan 2027).
    const t1Mobile = introScreensForLevel(tutorialOne, true);
    assert.deepEqual(t1Mobile.map((screen) => t(screen.headingKey)),
        ['Controls', 'Goal Placement', 'Placement Bonuses']);
    const mobile = introScreensForLevel(tutorialTwo, true);
    const desktop = introScreensForLevel(tutorialTwo, false);
    assert.equal(mobile.length, 3);
    assert.deepEqual(mobile.map((screen) => t(screen.headingKey)),
        ['Thrust', 'Thrust meter', 'Objective']);
    const sentences = (text) => text.split(/(?<=[.!?])\s+/);
    assert.equal(sentences(t(t1Mobile[0].bodyKey)).length, 1);
    assert.ok(!t(t1Mobile[0].bodyKey).includes('THRUST'));
    assert.ok(t(t1Mobile[0].bodyKey).includes('joystick'));
    assert.ok(t(mobile[0].bodyKey).includes('Tap THRUST'));
    assert.ok(t(mobile[0].bodyKey).includes('Hold THRUST'));
    assert.ok(t(desktop[0].bodyKey).includes('Tap Space'));
    assert.ok(t(desktop[0].bodyKey).includes('Hold Space'));
    assert.equal(sentences(t(mobile[0].bodyKey)).length, 2);
    for (const screens of [mobile, desktop]) {
        const meterSentences = sentences(t(screens[1].bodyKey));
        assert.equal(meterSentences.length, 2);
        assert.ok(meterSentences[0].startsWith(
            'Make sure to keep an eye on how much thrust you have'));
        assert.equal(meterSentences[1],
            'Thrust always regens but is faster when you are landed.');
    }
    // Goal moved back the same distance again (Bill, 29 Dec 2026):
    // edge-to-edge gap doubled from 21 to 42 units.
    const [t1Start, t1Finish] = tutorialTwo.blocks;
    assert.equal(t1Finish.z, -48);
    assert.equal(
        (t1Start.z - t1Start.depth / 2) -
            (t1Finish.z + t1Finish.depth / 2),
        42);
    assert.equal(mobile[2].bodyKey, desktop[2].bodyKey);
    for (const screen of [...mobile, ...desktop]) {
        assert.notEqual(t(screen.bodyKey), screen.bodyKey);
        assert.equal(screen.includeControls, false);
    }
    // T2: one screen, heading is the lesson name alone (no "T2 —"),
    // Bill's two sentences, no controls line; goal raised 50%
    // again to top 15 (Bill, 29 Dec 2026).
    const t2Screens = introScreensForLevel(tutorialThree, true);
    assert.equal(t2Screens.length, 1);
    assert.equal(t(t2Screens[0].headingKey), 'Thrusting Up');
    assert.equal(t2Screens[0].includeControls, false);
    assert.deepEqual(sentences(t(t2Screens[0].bodyKey)), [
        'Rapidly tap thrust to climb vertically.',
        'Once high enough move forward onto the goal.',
    ]);
    assert.equal(
        tutorialThree.blocks.find((block) => block.type === 'finish').top,
        15);
    // Every other level: its existing intro text as one screen, with
    // the device controls line, until Bill reviews the content.
    for (const level of catalogue.filter(
        (entry) => entry.id !== 'T1' && entry.id !== 'T2' && entry.id !== 'T3' && entry.id !== 'T4' && entry.id !== 'T5')) {
        const screens = introScreensForLevel(level, true);
        assert.equal(screens.length, 1, level.id);
        assert.equal(screens[0].bodyKey, level.introKey);
        assert.equal(screens[0].includeControls, true);
    }
    // Malformed staged screens are rejected by catalogue validation.
    assert.ok(validateLevelDefinition({
        ...tutorialTwo, introScreens: [],
    }).some((error) => error.includes('introScreens')));
    assert.ok(validateLevelDefinition({
        ...tutorialTwo,
        introScreens: [{headingKey: 'x', mobileBodyKey: 'y'}],
    }).some((error) => error.includes('introScreens')));

    // Frozen until cleared: reset into intro does not run the game
    // or physics, clearing the last screen starts it, R skips intro,
    // and touch controls hide behind the screens.
    const read = (path) => readFileSync(
        new URL(`../${path}`, import.meta.url), 'utf8');
    const code = read('public/js/code.js');
    assert.ok(code.includes(
        'gameState.gameRunning = startImmediately && !showIntro'));
    assert.ok(code.includes('gameState.pausePhysics = showIntro'));
    assert.ok(code.includes('function startLevelAfterIntro()'));
    assert.ok(code.includes('resetLevel(true, {skipIntro: true})'));
    assert.ok(code.includes("gameState.screen === 'levelIntro' ||"));
    assert.ok(!code.includes('levelIntroSeconds'));
    const handlers = read('public/js/eventHandlers.js');
    assert.ok(handlers.includes("gameState.screen === 'levelIntro'"));
    assert.ok(handlers.includes('gameState.introNav ='));
    const htmlSetup = read('public/js/htmlSetup.js');
    assert.ok(htmlSetup.includes("'introBackButton'"));
    assert.ok(htmlSetup.includes("'introNextButton'"));
    assert.ok(htmlSetup.includes("t('controls.start')"));
    // One sentence per line on intro screens (Bill, 29 Dec 2026).
    assert.ok(htmlSetup.includes('levelIntroSentence'));
    assert.ok(htmlSetup.includes('.split(/(?<=[.!?])\\s+/)'));
    // Lesson id/title/page count renders after the body, at the
    // bottom of the box (Bill, 29 Dec 2026).
    assert.ok(htmlSetup.indexOf('levelIntroBody') <
        htmlSetup.indexOf('levelIntroMeta'));
    const css = read('public/css/game.css');
    assert.ok(css.includes('.levelIntroMeta'));
    assert.ok(css.includes('margin-top: 24px;'));
});

test('catalogue validation rejects contradictory completion criteria', () => {
    const clone = () => structuredClone(levelOne);

    const tutorialWithTimer = clone();
    tutorialWithTimer.id = 'T1';
    tutorialWithTimer.category = 'tutorial';
    tutorialWithTimer.difficulty = 'tutorial';
    assert.ok(validateLevelDefinition(tutorialWithTimer).some(
        (error) => error.includes('no timer')));
    assert.ok(validateLevelDefinition(tutorialWithTimer).some(
        (error) => error.includes('event sequence')));

    const trickWithoutScore = clone();
    trickWithoutScore.completion = {
        requiresGoal: false, minimumScore: null, minimumCombo: null,
        requiredEvents: [],
    };
    trickWithoutScore.blocks = trickWithoutScore.blocks.filter(
        (block) => block.type !== 'finish');
    assert.ok(validateLevelDefinition(trickWithoutScore).some(
        (error) => error.includes('minimum score')));

    const wrongPrefix = clone();
    wrongPrefix.id = 'M1';
    assert.ok(validateLevelDefinition(wrongPrefix).some(
        (error) => error.includes('prefix must match')));

    assert.ok(validateCatalogue([levelOne, clone()]).some(
        (error) => error.includes('duplicate level id')));
});

test('level load/unload/load repeatedly disposes graphics and physics', () => {
    const created = {geometries: [], materials: [], textures: [], ammo: []};
    class FakeObject {
        constructor() {
            this.children = [];
            this.parent = null;
            this.userData = {};
            this.position = {set() {}};
            this.rotation = {set() {}, y: 0};
        }
        add(child) { child.parent = this; this.children.push(child); }
        remove(child) {
            this.children = this.children.filter((item) => item !== child);
            if (child.parent === this) child.parent = null;
        }
    }
    class FakeGeometry {
        constructor() { this.disposeCount = 0; created.geometries.push(this); }
        dispose() { this.disposeCount++; }
    }
    class FakeTexture {
        constructor() { this.disposeCount = 0; created.textures.push(this); }
        dispose() { this.disposeCount++; }
    }
    class FakeMaterial {
        constructor(options = {}) {
            Object.assign(this, options);
            for (const field of ['color', 'emissive']) {
                if (typeof this[field] === 'number') {
                    this[field] = {value: this[field], setHex(v) { this.value = v; }};
                }
            }
            this.disposeCount = 0;
            created.materials.push(this);
        }
        dispose() { this.disposeCount++; }
    }
    class FakeMesh extends FakeObject {
        constructor(geometry, material) {
            super(); this.geometry = geometry; this.material = material;
        }
    }
    const fakeThree = {
        Group: class extends FakeObject {},
        Mesh: FakeMesh,
        LineSegments: FakeMesh,
        BoxGeometry: FakeGeometry,
        PlaneGeometry: FakeGeometry,
        CubeGeometry: FakeGeometry,
        EdgesGeometry: FakeGeometry,
        MeshPhongMaterial: FakeMaterial,
        MeshBasicMaterial: FakeMaterial,
        LineBasicMaterial: FakeMaterial,
        MeshFaceMaterial: class { constructor(materials) { this.materials = materials; } },
        CanvasTexture: FakeTexture,
        CubeTexture: FakeTexture,
        TextureLoader: class { load(url, onLoad) { const tex = new FakeTexture(); if (onLoad) onLoad(tex); return tex; } },
        ImageUtils: {loadTextureCube() { return new FakeTexture(); }},
        CubeTextureLoader: class { load(urls, onLoad) { const tex = new FakeTexture(); if (onLoad) onLoad(tex); return tex; } },
        DoubleSide: 2,
        MixOperation: 1,
        RGBFormat: 3,
    };
    class FakeAmmoObject {
        constructor() { this.destroyCount = 0; created.ammo.push(this); }
        setIdentity() {}
        setOrigin() {}
        setRotation() {}
        setEulerZYX() {}
        setMargin() {}
        setFriction() {}
        setRollingFriction() {}
        setRestitution() {}
        setUserIndex(index) { this.userIndex = index; }
    }
    const fakeAmmo = {
        btVector3: FakeAmmoObject,
        btTransform: FakeAmmoObject,
        btQuaternion: FakeAmmoObject,
        btDefaultMotionState: FakeAmmoObject,
        btBoxShape: FakeAmmoObject,
        btRigidBodyConstructionInfo: FakeAmmoObject,
        btRigidBody: FakeAmmoObject,
        destroy(object) { object.destroyCount++; },
    };
    const fakeDocument = {
        createElement() {
            return {
                width: 0, height: 0,
                getContext() { return {fillStyle: '', fillRect() {}}; },
            };
        },
    };
    const envCache = createEnvironmentMapCache({THREE: fakeThree});
    const ground = createNewGround({
        THREE: fakeThree,
        Ammo: fakeAmmo,
        document: fakeDocument,
        getEnvironmentMap: (level) => envCache.get(level),
    });
    const skybox = createSkybox({THREE: fakeThree});
    const scene = new FakeObject();
    const bodies = new Set();
    const physicsWorld = {
        addRigidBody(body) { bodies.add(body); },
        removeRigidBody(body) { bodies.delete(body); },
    };

    for (let cycle = 0; cycle < 25; cycle++) {
        skybox.loadForLevel(levelTwo, scene);
        ground.loadLevel(levelTwo, scene, physicsWorld);
        assert.equal(ground.getLoadedLevelId(), 'E2');
        assert.equal(skybox.getLoadedLevelId(), 'E2');
        assert.equal(ground.getRuntimeBlocks().length, 12);
        assert.equal(bodies.size, 12);
        assert.equal(scene.children.length, 2);
        ground.setCheckpointVisited('checkpoint-1');
        ground.resetCheckpointVisuals();
        assert.equal(ground.unloadLevel(scene, physicsWorld), true);
        assert.equal(skybox.unload(scene), true);
        envCache.dispose();
        assert.equal(ground.isLoaded(), false);
        assert.equal(ground.getRuntimeBlocks().length, 0);
        assert.equal(bodies.size, 0);
        assert.equal(scene.children.length, 0);
        assert.equal(ground.unloadLevel(scene, physicsWorld), false);
    }

    // Every created GPU/Ammo resource was disposed exactly once, including
    // chequered canvas textures, skybox textures and environment cubemaps.
    for (const resource of [...created.geometries, ...created.materials,
        ...created.textures]) {
        assert.equal(resource.disposeCount, 1);
    }
    for (const object of created.ammo) {
        assert.equal(object.destroyCount, 1);
    }

    // Switching to E3 loads the wood skybox/environment and back.
    skybox.loadForLevel(levelThree, scene);
    ground.loadLevel(levelThree, scene, physicsWorld);
    assert.equal(ground.getLoadedLevelId(), 'E3');
    assert.equal(skybox.getLoadedEnvironment(), 'wood');
    assert.equal(ground.getRuntimeBlocks().length, levelThree.blocks.length);
    assert.equal(bodies.size, levelThree.blocks.length);
    ground.unloadLevel(scene, physicsWorld);
    skybox.unload(scene);
    envCache.dispose();
    assert.equal(scene.children.length, 0);
    assert.equal(bodies.size, 0);

    // Environment cache: same level reuses, switching disposes the old map.
    const first = envCache.get(levelOne);
    assert.equal(envCache.get(levelOne), first);
    const other = {...levelOne, id: 'E2', environment: 'wood',
        environmentFormat: 'jpg'};
    const second = envCache.get(other);
    assert.notEqual(second, first);
    assert.equal(first.disposeCount, 1);
    envCache.dispose();
    assert.equal(second.disposeCount, 1);
    for (const resource of [...created.geometries, ...created.materials,
        ...created.textures]) {
        assert.equal(resource.disposeCount, 1);
    }
    for (const object of created.ammo) {
        assert.equal(object.destroyCount, 1);
    }
});

test('progression: mandatory tutorials gate E1, sequential rules', () => {
    const fakeLevel = (id, category) => ({id, category});
    const fakeCatalogue = [
        fakeLevel('T1', 'tutorial'), fakeLevel('T2', 'tutorial'),
        fakeLevel('E1', 'easy'), fakeLevel('E2', 'easy'),
        fakeLevel('M1', 'medium'), fakeLevel('M2', 'medium'),
        fakeLevel('H1', 'hard'),
    ];
    const unlocked = (id, completed) => isUnlocked(
        fakeCatalogue.find((level) => level.id === id),
        fakeCatalogue, completed);
    // Tutorials in order: only T1 open at the start (Bill, 1 Jan 2027).
    // Step 2a/D8: no unintroduced block types in the catalogue;
    // E3 is all normal blocks with a full 90-degree wall. Slippery
    // debuts on T4's speed chute (Bill, 2 Jan 2027) and nowhere
    // else yet.
    for (const level of catalogue) {
        for (const block of level.blocks) {
            assert.ok(!['bouncy', 'step', 'narrow']
                .includes(block.type),
                `${level.id} ${block.id} type ${block.type}`);
            if (block.type === 'slippery') {
                assert.equal(level.id, 'T4');
            }
        }
    }
    assert.ok(levelThree.blocks.some(
        (block) => Math.abs(block.rotationZ) === 90));
    assert.equal(levelThree.version, 2);
    assert.equal(unlocked('T1', []), true);
    assert.equal(unlocked('T2', []), false);
    assert.equal(unlocked('T2', ['T1']), true);
    assert.deepEqual(unlockRequirement(fakeCatalogue[1], fakeCatalogue),
        {kind: 'completeLevel', levelId: 'T1'});
    // Mandatory tutorials (D1/D2): E1 locked until all T complete.
    assert.equal(unlocked('E1', []), false);
    assert.equal(unlocked('E1', ['T1']), false);
    assert.equal(unlocked('E1', ['T1', 'T2']), true);
    // Grandfathered (D3): already-completed E1 stays accessible.
    assert.equal(unlocked('E1', ['E1']), true);
    assert.deepEqual(unlockRequirement(fakeCatalogue[2], fakeCatalogue),
        {kind: 'completeAll', category: 'tutorial'});
    assert.equal(unlocked('E2', []), false);
    assert.equal(unlocked('E2', ['E1']), true);
    assert.equal(unlocked('M1', ['E1']), false);
    assert.equal(unlocked('M1', ['E1', 'E2']), true);
    assert.equal(unlocked('M2', ['E1', 'E2']), false);
    assert.equal(unlocked('H1', ['E1', 'E2', 'M1']), false);
    assert.equal(unlocked('H1', ['E1', 'E2', 'M1', 'M2']), true);
    assert.equal(nextLevelId(fakeCatalogue[2], fakeCatalogue), 'E2');
    // Next follows catalogue order across categories (plan Step 1/D5).
    assert.equal(nextLevelId(fakeCatalogue[1], fakeCatalogue), 'E1');
    assert.equal(nextLevelId(fakeCatalogue[3], fakeCatalogue), 'M1');
    assert.equal(nextLevelId(fakeCatalogue[6], fakeCatalogue), null);

    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const store = createProgressionStore(storage, catalogue);
    // New players start on the first tutorial.
    assert.equal(store.getState().selectedLevelId, 'T1');
    assert.equal(store.isUnlocked(tutorialOne), true);
    assert.equal(store.isUnlocked(tutorialTwo), false);
    assert.equal(store.selectLevel('E1'), false);
    store.completeLevel('T1');
    store.completeLevel('T2');
    assert.equal(store.selectLevel('E1'), false);
    store.completeLevel('T3');
    assert.equal(store.selectLevel('E1'), false);
    store.completeLevel('T4');
    assert.equal(store.selectLevel('E1'), false);
    store.completeLevel('T5');
    assert.equal(store.selectLevel('E1'), true);
    assert.equal(store.completeLevel('E1').newlyCompleted, true);
    assert.equal(store.completeLevel('E1').newlyCompleted, false);
    const reloaded = createProgressionStore(storage, catalogue);
    assert.deepEqual(reloaded.getState().completedLevelIds,
        ['T1', 'T2', 'T3', 'T4', 'T5', 'E1']);
    // Saved selection locked by the gate falls back to first
    // incomplete tutorial.
    data.set('block.progression.v1', JSON.stringify(
        {completedLevelIds: ['T1'], selectedLevelId: 'E1'}));
    assert.equal(createProgressionStore(storage, catalogue)
        .getState().selectedLevelId, 'T2');

    // High-score latch: flips on last tutorial, never re-locks.
    data.clear();
    const latch = createProgressionStore(storage, catalogue);
    assert.equal(latch.isHighScoresUnlocked(), false);
    assert.equal(latch.completeLevel('T1').highScoresJustUnlocked, false);
    assert.equal(latch.isHighScoresUnlocked(), false);
    assert.equal(latch.completeLevel('T2').highScoresJustUnlocked, false);
    assert.equal(latch.completeLevel('T3').highScoresJustUnlocked, false);
    assert.equal(latch.completeLevel('T4').highScoresJustUnlocked, false);
    assert.equal(latch.completeLevel('T5').highScoresJustUnlocked, true);
    assert.equal(latch.isHighScoresUnlocked(), true);
    const latchReloaded = createProgressionStore(storage, catalogue);
    assert.equal(latchReloaded.isHighScoresUnlocked(), true);
    latchReloaded.resetProgress();
    assert.equal(latchReloaded.isHighScoresUnlocked(), false);
    // Grandfathered: E1 already completed before the latch existed.
    data.set('block.progression.v1', JSON.stringify(
        {completedLevelIds: ['E1'], selectedLevelId: 'E1'}));
    assert.equal(createProgressionStore(storage, catalogue)
        .isHighScoresUnlocked(), true);

    data.clear();
    const fresh = createProgressionStore(storage, catalogue);
    assert.equal(fresh.seedFromRecords(
        () => ({highestFinalScore: 1234})), true);
    assert.equal(fresh.isCompleted('E1'), true);
});

test('unlock-all override and reset progress', () => {
    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const catalogue = [levelOne, levelTwo];
    const store = createProgressionStore(storage, catalogue);
    assert.equal(store.isUnlocked(catalogue[1]), false);
    assert.equal(store.selectLevel('E2'), false);
    store.unlockAll();
    assert.equal(store.isUnlocked(catalogue[1]), true);
    assert.equal(store.isCompleted('E2'), false);
    assert.equal(store.selectLevel('E2'), true);
    const reopened = createProgressionStore(storage, catalogue);
    assert.equal(reopened.getState().allUnlocked, true);
    assert.equal(reopened.resetProgress(), 'E1');
    assert.equal(reopened.isUnlocked(catalogue[1]), false);
    assert.equal(reopened.getState().selectedLevelId, 'E1');
});

test('achievements and settings stores persist tolerantly', () => {
    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const achievements = createAchievementStore(storage);
    // Zero tutorials in catalogue: must not auto-unlock.
    assert.deepEqual(achievements.evaluate({
        catalogue, completedLevelIds: ['E1'],
    }), []);
    const newly = achievements.evaluate({
        catalogue: [{id: 'T1', category: 'tutorial'}],
        completedLevelIds: ['T1'],
        result: {highestBankedMultiplier: 5},
    });
    assert.deepEqual(newly.map((item) => item.id).sort(),
        ['allTutorials', 'comboX5']);
    assert.equal(createAchievementStore(storage).isUnlocked('comboX5'), true);

    const settings = createSettingsStore(storage);
    assert.equal(settings.get().cameraFollow, true);
    settings.update({cameraFollow: false, musicVolume: 2, sfxVolume: -1});
    assert.deepEqual(
        (({cameraFollow, musicVolume, sfxVolume}) =>
            ({cameraFollow, musicVolume, sfxVolume}))(
            createSettingsStore(storage).get()),
        {cameraFollow: false, musicVolume: 1, sfxVolume: 0});
    data.set('block.settings.v1', 'not json');
    assert.equal(createSettingsStore(storage).get().cameraFollow, true);
});

test('level select group headings have strings', () => {
    for (const category of levels.categories) {
        assert.notEqual(t(`levelSelect.${category.id}`),
            `levelSelect.${category.id}`);
    }
});

test('front-end state machine transitions and focus wrap', () => {
    assert.equal(transition('title', 'continue'), 'mainMenu');
    assert.equal(transition('title', 'play'), 'title');
    assert.equal(transition('mainMenu', 'play'), 'levelIntro');
    assert.equal(transition('levelIntro', 'start'), 'playing');
    assert.equal(transition('levelIntro', 'back'), 'mainMenu');
    assert.equal(transition('mainMenu', 'levelSelect'), 'levelSelect');
    assert.equal(transition('levelSelect', 'back'), 'mainMenu');
    assert.equal(transition('levelSelect', 'selectLevel'), 'mainMenu');
    assert.equal(transition('achievements', 'back'), 'mainMenu');
    assert.equal(transition('options', 'back'), 'mainMenu');
    assert.equal(transition('mainMenu', 'back'), 'title');
    assert.equal(transition('playing', 'complete'), 'levelComplete');
    assert.equal(transition('levelComplete', 'end'), 'mainMenu');
    assert.equal(transition('playing', 'gameOver'), 'gameOver');
    assert.equal(transition('gameOver', 'retry'), 'levelIntro');
    assert.equal(transition('gameOver', 'mainMenu'), 'mainMenu');
    assert.equal(moveFocus(0, -1, 4), 3);
    assert.equal(moveFocus(3, 1, 4), 0);
});

test('records only update from counted runs and mark old builds', () => {
    const data = new Map();
    const storage = {
        getItem: (key) => data.get(key) ?? null,
        setItem: (key, value) => data.set(key, value),
    };
    const store = createRecordStore(storage);
    const level = {number: 1, version: 1, mode: 'goal'};
    const ignored = store.update(level, {
        counts: false, finalScore: 99999,
    });
    assert.equal(ignored.record, null);
    const first = store.update(level, {
        counts: true, successful: true, mode: 'goal', finalScore: 5000,
        completionTimeSeconds: 40, bestBankedComboPoints: 2000,
        highestBankedComboActions: 4, highestBankedMultiplier: 4,
    });
    assert.ok(first.newRecords.includes('Highest score'));
    const slower = store.update(level, {
        counts: true, successful: true, mode: 'goal', finalScore: 4000,
        completionTimeSeconds: 50, bestBankedComboPoints: 1000,
        highestBankedComboActions: 2, highestBankedMultiplier: 2,
    });
    assert.equal(slower.record.highestFinalScore, 5000);
    assert.equal(slower.record.fastestGoalTimeSeconds, 40);
    assert.equal(store.loadAnyVersion(1, 2).oldBuild, true);
});


test('category stats apportion banked multiplier and losses', () => {
    const scoring = createScoringState({...gameConfig.scoring, comboWindowSeconds: 0.6});
    scoring.addEvent({type: 'rotationSequence', basePoints: 250, count: 2, timeSeconds: 0});
    scoring.addEvent({type: 'faceContact', basePoints: 100, timeSeconds: 0.1});
    scoring.addEvent({type: 'edgeLanding', basePoints: 2500, timeSeconds: 0.2});
    scoring.update(1);
    const state = scoring.getState();
    assert.equal(state.categoryStats.rotations.count, 2);
    assert.equal(state.categoryStats.rotations.bankedPoints, 750);
    assert.equal(state.categoryStats.faceTouches.bankedPoints, 300);
    assert.equal(state.categoryStats.edgeLandings.bankedPoints, 7500);
    const categoryTotal = Object.values(state.categoryStats)
        .reduce((sum, item) => sum + item.bankedPoints, 0);
    assert.equal(categoryTotal, state.bankedScore);
    scoring.applyFall(2);
    assert.equal(scoring.getState().fallCount, 1);
    assert.ok(scoring.getState().fallPenaltyTotal >= 1000);
});

test('combo window defaults to three seconds', () => {
    assert.equal(gameConfig.scoring.comboWindowSeconds, 3);
});


test('half rotations score and only new maximum resets combo timer', () => {
    const tracker = createRotationTracker();
    const axis = {x: 1, y: 0, z: 0};
    tracker.observe(quaternionAroundAxis(axis, 0), true);
    let state;
    for (let degrees = 30; degrees <= 180; degrees += 30) {
        state = tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    assert.equal(state.pendingRotations, 0.5);
    assert.equal(state.pendingBasePoints, 50);
    assert.equal(state.newHalfRotations, 1);
    // Reverse and re-cross same half: no new timer reset.
    for (let degrees = 150; degrees >= 90; degrees -= 30) {
        state = tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    for (let degrees = 120; degrees <= 180; degrees += 30) {
        state = tracker.observe(quaternionAroundAxis(axis, degrees), true);
    }
    assert.equal(state.newHalfRotations, 0);
    const scoring = createScoringState(gameConfig.scoring);
    scoring.addEvent({type: 'faceContact', basePoints: 100, timeSeconds: 0});
    assert.equal(scoring.extendCombo(2.9), true);
    assert.ok(Math.abs(scoring.getState(2.9).comboTimeRemainingSeconds - 3) < 1e-9);
});


test('checkpoint triggers when any part of player enters volume', () => {
    const tracker = createCheckpointTracker({blocks: [
        {id: 'checkpoint-1', x: 0, z: 0, width: 6, depth: 6, top: 0, type: 'checkpoint'},
        {id: 'finish', x: 0, z: -30, width: 6, depth: 6, top: 0, type: 'finish'},
    ]}, {...gameConfig.checkpoints, tileThickness: 2});
    // Centre passes 4 units to side (outside 6-wide trigger), but player
    // half-width 1.5 means edge reaches x=2.5, inside trigger.
    const results = tracker.observeSegment(
        {x: 4, y: 1, z: 6}, {x: 4, y: 1, z: -6},
        {overallSpeed: 5, playerHalfExtents: {x: 1.5, y: 0.5, z: 1.5},
         playerQuaternion: {x: 0, y: 0, z: 0, w: 1}}
    );
    assert.equal(results[0].checkpointId, 'checkpoint-1');
});


test('goal completion needs slab inside four edges and stationary', () => {
    const tracker = createCheckpointTracker({blocks: [
        {id: 'finish', x: 0, z: 0, width: 9, depth: 9, top: 6, type: 'finish'},
    ]}, {...gameConfig.checkpoints, tileThickness: 2});
    const base = {playerHalfExtents: {x: 1.5, y: 0.5, z: 1.5},
        playerQuaternion: {x: 0, y: 0, z: 0, w: 1}};
    const settled = {x: 0, y: 6.5, z: 0};
    // Moving through the goal volume: no completion.
    assert.equal(tracker.observeSegment(
        {x: 0, y: 7, z: 6}, settled,
        {...base, overallSpeed: 5, hasContact: true}).length, 0);
    // Stationary but hovering above the goal (no contact).
    assert.equal(tracker.observeSegment(
        {x: 0, y: 9, z: 0}, {x: 0, y: 9, z: 0},
        {...base, overallSpeed: 0, hasContact: false}).length, 0);
    // Landed and stationary but hanging over an edge (corner x=5.5
    // beyond the 4.5 edge): no completion.
    assert.equal(tracker.observeSegment(
        {x: 4, y: 6.5, z: 0}, {x: 4, y: 6.5, z: 0},
        {...base, overallSpeed: 0, hasContact: true}).length, 0);
    // Inside the edges and landed but still spinning.
    assert.equal(tracker.observeSegment(
        settled, settled,
        {...base, overallSpeed: 0, angularSpeed: 2,
         hasContact: true}).length, 0);
    // Inside the four edges, landed and stationary: completes.
    const results = tracker.observeSegment(
        settled, settled,
        {...base, overallSpeed: 0, angularSpeed: 0, hasContact: true});
    assert.equal(results[0].type, 'finalCheckpoint');
    // Centre/alignment bonus inputs (Bill, 29 Dec 2026): dead
    // centre and square reads 0 distance / 0 degrees.
    assert.equal(results[0].centreDistance, 0);
    assert.ok(results[0].rotationDegrees < 1e-9);
    // Off-centre, 45-degree yaw: distance and deviation reported.
    const yaw45 = createCheckpointTracker({blocks: [
        {id: 'finish', x: 0, z: 0, width: 9, depth: 9, top: 6, type: 'finish'},
    ]}, {...gameConfig.checkpoints, tileThickness: 2});
    const rotated = yaw45.observeSegment(
        {x: 1, y: 6.5, z: 0}, {x: 1, y: 6.5, z: 0},
        {...base, overallSpeed: 0, angularSpeed: 0, hasContact: true,
         playerQuaternion: {x: 0, y: Math.sin(Math.PI / 8), z: 0,
             w: Math.cos(Math.PI / 8)}});
    assert.equal(rotated[0].type, 'finalCheckpoint');
    assert.equal(rotated[0].centreDistance, 1);
    assert.ok(Math.abs(rotated[0].rotationDegrees - 45) < 1e-9);
    // Alignment ignores which face is down (Bill, 29 Dec 2026):
    // flat upside-down and square on a side both read 0 degrees.
    for (const [quaternion, y] of [
        [{x: 1, y: 0, z: 0, w: 0}, 6.5],
        [{x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2}, 7.5],
    ]) {
        const tracker2 = createCheckpointTracker({blocks: [
            {id: 'finish', x: 0, z: 0, width: 9, depth: 9, top: 6,
             type: 'finish'},
        ]}, {...gameConfig.checkpoints, tileThickness: 2});
        const settled2 = tracker2.observeSegment(
            {x: 0, y, z: 0}, {x: 0, y, z: 0},
            {...base, overallSpeed: 0, angularSpeed: 0,
             hasContact: true, playerQuaternion: quaternion});
        assert.equal(settled2[0].type, 'finalCheckpoint');
        assert.ok(settled2[0].rotationDegrees < 1e-9);
    }
    // Goal speed and height bonuses removed; centre/alignment
    // capped at 1000.
    assert.equal(gameConfig.checkpoints.goalSpeedPointsPerUnit, undefined);
    assert.equal(gameConfig.checkpoints.goalHeightPointsPerUnit, undefined);
    assert.equal(gameConfig.checkpoints.goalCentreMaxPoints, 1000);
    assert.equal(gameConfig.checkpoints.goalAlignmentMaxPoints, 1000);
});


test('record store clearAll removes only block records', () => {
    const data = new Map([
        ['block.records.level1.v2', '{}'],
        ['block.records.level1.v1', '{}'],
        ['other', 'keep'],
    ]);
    const storage = {
        get length() { return data.size; },
        key: (i) => [...data.keys()][i],
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, v),
        removeItem: (k) => data.delete(k),
    };
    assert.equal(createRecordStore(storage).clearAll(), 2);
    assert.deepEqual([...data.keys()], ['other']);
});


test('player-facing string keys exist and placeholders format', () => {
    assert.equal(t('hud.sessionScore'), 'Session score');
    assert.equal(t('notifications.checkpoint', {visited: 1, required: 2}),
        'Checkpoint 1/2');
    assert.equal(t('missing.key'), 'missing.key');
    const sources = ['htmlSetup.js', 'code.js', 'hud.js', 'loadingScreen.js']
        .map((file) => readFileSync(new URL(`../public/js/${file}`, import.meta.url), 'utf8'))
        .join('\n');
    const keys = [...sources.matchAll(/t\('([a-z]+\.[A-Za-z0-9]+)'/g)]
        .map((match) => match[1]);
    assert.ok(keys.length > 40);
    for (const key of new Set(keys)) {
        assert.notEqual(t(key), key, `missing string ${key}`);
    }
    assert.ok(strings.start.mobileStart);
    assert.ok(strings.start.desktopStart);
    assert.notEqual(strings.gameOver.mobileTryAgain,
        strings.gameOver.desktopTryAgain);
});


test('title screen waits for Enter or tap, then main menu', async () => {
    const {readFile} = await import('node:fs/promises');
    const handlers = await readFile(
        new URL('../public/js/eventHandlers.js', import.meta.url), 'utf8');
    // Title waits for Enter/tap and continues to the main menu; only
    // R during play requests a restart directly.
    assert.equal((handlers.match(/startRequested = true/g) || []).length, 1);
    assert.ok(handlers.includes("gameState.screen === 'title'"));
    assert.ok(handlers.includes("{action: 'continue'}"));
    assert.ok(handlers.includes('frontendScreen.addEventListener'));
    const css = await readFile(
        new URL('../public/css/game.css', import.meta.url), 'utf8');
    assert.ok(css.includes('.frontendScreen'));
    // Title is very minimal (Bill, 29 Dec 2026): BLOCK plus the
    // start prompt, no controls text; the title panel is wider than
    // the desktop logo so BLOCK centres instead of overflowing the
    // 440px menu panel to one side.
    const frontend = await readFile(
        new URL('../public/js/frontend.js', import.meta.url), 'utf8');
    const titleHtml = frontend.slice(
        frontend.indexOf('function titleHtml'),
        frontend.indexOf('function mainMenuHtml'));
    assert.ok(!titleHtml.includes('titleControls'));
    assert.ok(!titleHtml.includes('mobileControls'));
    assert.ok(!titleHtml.includes('desktopControls'));
    assert.ok(css.includes(
        '.frontendPanel.frontendTitle { width: min(960px, 100%); }'));
    assert.ok(css.includes('text-indent: 0.08em;'));
});


test('player-centred HUD: time/score under thrust bar, per-level switches', () => {
    const read = (path) => readFileSync(
        new URL(`../${path}`, import.meta.url), 'utf8');
    const hud = read('public/js/hud.js');
    // Fractional internal score must never reach the HUD raw.
    assert.ok(hud.includes("Math.round(gameState.score)"));
    assert.ok(!hud.includes("'playerScore', gameState.score"));
    const htmlSetup = read('public/js/htmlSetup.js');
    assert.ok(htmlSetup.includes('Math.round(gameState.score)'));
    // Thrust meter lives in the player-tracking indicator, not the
    // top HUD, and code.js positions it below the player in play.
    assert.ok(htmlSetup.includes("'thrustIndicator'"));
    assert.ok(!htmlSetup.includes('hudThrustMeter'));
    const code = read('public/js/code.js');
    assert.ok(code.includes("getElementById('thrustIndicator')"));
    assert.ok(code.includes('thrustIndicator.hidden = !showCluster'));
    // Top HUD gone (Bill, 30 Dec 2026): session score at the left
    // end of the thrust bar, time at the right end (swapped so a red
    // bar is not misread as the time), no level readout.
    for (const source of [htmlSetup, code, read('public/js/cssSetup.js')]) {
        assert.ok(!source.includes('playerHud'));
    }
    assert.ok(htmlSetup.includes("'hudStats'"));
    assert.ok(htmlSetup.indexOf("'playerScore'") <
        htmlSetup.indexOf("'timeRemaining'"));
    assert.ok(!htmlSetup.includes('playerLevel'));
    // Time scales white to red over the warning window.
    assert.equal(gameConfig.hud.timeWarningSeconds, 15);
    assert.ok(hud.includes('gameConfig.hud.timeWarningSeconds'));
    assert.ok(hud.includes('rgb(255, ${greenBlue}, ${greenBlue})'));
    // Per-level HUD element switches: defaults all on, T1/T2 thrust
    // only, partial overrides merge, invalid declarations rejected.
    assert.deepEqual(hudElementsForLevel(levelOne), {
        thrust: true, combo: true, rotations: true,
        notifications: true, time: true, score: true,
    });
    for (const tutorial of [tutorialTwo, tutorialThree]) {
        assert.deepEqual(hudElementsForLevel(tutorial), {
            thrust: true, combo: false, rotations: false,
            notifications: false, time: false, score: false,
        });
    }
    // Tutorial staging (Bill, 2 Jan 2027): T1 shows no score or
    // skills at all; T4 shows only checkpoint notifications and
    // T5 only Impact, both without score/combo/rotations.
    assert.deepEqual(hudElementsForLevel(tutorialOne), {
        thrust: false, combo: false, rotations: false,
        notifications: false, time: false, score: false,
    });
    for (const tutorial of [tutorialFour, tutorialFive]) {
        assert.deepEqual(hudElementsForLevel(tutorial), {
            thrust: true, combo: false, rotations: false,
            notifications: true, time: false, score: false,
        });
    }
    assert.deepEqual(visibleNotificationsForLevel(tutorialFour),
        ['checkpoint', 'checkpointsMissing']);
    assert.deepEqual(visibleNotificationsForLevel(tutorialFive),
        ['impact']);
    assert.equal(visibleNotificationsForLevel(levelOne), null);
    assert.ok(validateLevelDefinition(
        {...levelOne, visibleNotifications: ['bogus']}).some(
        (error) => error.includes('visibleNotifications')));
    // notify() filters by category, and challenge mode lifts the
    // restriction along with the rest of the staged HUD.
    assert.ok(code.includes('visible.includes(category)'));
    assert.ok(code.includes(
        'levels.visibleNotificationsForLevel(level)'));
    assert.ok(code.includes('gameState.visibleNotifications = null;'));
    // Checkpoint notification is just Checkpoint x/y +NNN (the
    // pool appends the points); contributions are kept for the
    // tutorial completion breakdown instead.
    assert.ok(code.includes("t('notifications.checkpoint',"));
    assert.ok(!code.includes('checkpointSpin'));
    assert.ok(code.includes('gameState.checkpointBreakdown.push({'));
    assert.ok(code.includes('gameState.checkpointBreakdown = [];'));
    assert.ok(htmlSetup.includes('checkpointBreakdown'));
    assert.ok(htmlSetup.includes(
        "t('completion.heightColumn')"));
    assert.ok(!htmlSetup.includes('Checkpoint base'));
    assert.equal(hudElementsForLevel(
        {...levelOne, hudElements: {combo: false}}).combo, false);
    assert.equal(hudElementsForLevel(
        {...levelOne, hudElements: {combo: false}}).score, true);
    assert.ok(validateLevelDefinition(
        {...levelOne, hudElements: {bogus: true}}).some(
        (error) => error.includes('hudElements')));
    assert.ok(validateLevelDefinition(
        {...levelOne, hudElements: {combo: 'yes'}}).some(
        (error) => error.includes('hudElements')));
    assert.ok(code.includes(
        'gameState.hudElements = levels.hudElementsForLevel(level)'));
    assert.ok(code.includes('hudElements.combo && state.comboActive'));
    assert.ok(code.includes('!hudElements.rotations'));
    assert.ok(code.includes('!hudElements.notifications'));
    // No "Thrust" word on the indicator, and both it and the trick
    // notifications sit clear below the slab (Bill, 28 Dec 2026).
    assert.ok(!htmlSetup.includes('thrustIndicatorLabel'));
    assert.ok(code.includes('projected.y + 58'));
    assert.ok(code.includes('projected.normalizedY + 0.135'));
    // Nothing draws over the slab, even diagonal: HUD positions
    // against the slab's projected corner bounding box.
    assert.ok(code.includes('function playerScreenBounds('));
    assert.ok(code.includes('bounds.bottom + 12'));
    assert.ok(code.includes('bounds.bottom + 62'));
    assert.ok(code.includes('bounds.left - 84'));
    assert.ok(code.includes('bounds.right + 8'));
    // Tick segments are even: six taps at cost 16 means 100/6% each,
    // not 16% segments plus a narrow remainder notch.
    const cssSetup = read('public/js/cssSetup.js');
    assert.ok(cssSetup.includes('Math.floor(100 / activationCost)'));
    assert.ok(cssSetup.includes('100 / tapsFromFull'));
    const css = read('public/css/game.css');
    assert.ok(css.includes('.thrustIndicator'));
    assert.ok(!css.includes('.hudThrustMeter'));
    // Thrust bar is the same height as the combo timer bar (7px).
    const thrustCss = css.slice(css.indexOf('.thrustIndicator #thrustBarContainer'));
    assert.ok(thrustCss.slice(0, 400).includes('height: 7px'));
    // Column cluster: flex: 1 on the bar container would collapse
    // it to a white border line (Bill, 30 Dec 2026).
    assert.ok(thrustCss.slice(0, 400).includes('flex: none;'));
    assert.ok(!thrustCss.slice(0, 400).includes('flex: 1;'));
    assert.ok(css.includes('.comboSideTimer {\n    height: 7px;'));
    // Post-level buttons: one vertical stack under the message
    // panel, Next first and Back last (Bill, 31 Dec 2026); game-over
    // Retry/Main Menu in the same stack (Retry was covered in
    // portrait before, 30 Dec 2026).
    assert.ok(css.includes('.postLevelStack {'));
    assert.ok(htmlSetup.includes("'postLevelStack'"));
    assert.ok(htmlSetup.indexOf("'completionNextButton'") <
        htmlSetup.indexOf("'completionBackButton'"));
    assert.ok(code.includes("getElementById('postLevelStack')"));
    // Options has no thrust/camera toggles (Bill, 1 Jan 2027).
    const frontend = read('public/js/frontend.js');
    assert.ok(!frontend.includes('toggleCameraFollow'));
    assert.ok(!frontend.includes("button('thrustMode'"));
    // Stack everywhere incl. intros, dark over the scene.
    assert.ok(htmlSetup.indexOf("'introNextButton'") <
        htmlSetup.indexOf("'introBackButton'"));
    assert.ok(code.includes("gameState.screen === 'levelIntro'"));
    assert.ok(css.includes(
        '.postLevelStack .postLevelButton { background: rgba(0, 0, 0, 0.85); }'));
    // Skip-to-next-checkpoint debug walks unvisited checkpoints in
    // level order, then the goal (Bill, 30 Dec 2026).
    assert.ok(code.includes("'block:skip-checkpoint'"));
    assert.ok(code.includes('checkpoints.getState().missingIds[0]'));
    assert.ok(htmlSetup.includes('SKIP TO NEXT CHECKPOINT'));
    // Time/score slightly smaller than combo/rotations text.
    assert.ok(css.includes('.hudStats {'));
    assert.ok(css.includes('font-size: 13px;'));
    assert.ok(css.includes('font-size: 16px;'));
    assert.ok(!css.includes('playerHud'));
    // Spawn drop: on level start only, per-level configurable
    // (Bill, 29 Dec 2026): tutorials off, defaults elsewhere, a
    // level may override height/velocity (e.g. a combo tutorial).
    assert.ok(code.includes('levels.spawnDropForLevel('));
    assert.ok(code.includes('level, gameConfig.player.spawn'));
    assert.ok(code.includes('startImmediately ?'));
    assert.equal(gameConfig.player.spawn.heightOffset, 3);
    assert.equal(gameConfig.player.spawn.downwardVelocity, 0);
    // Tutorials spawn resting on the start block, no drop at all
    // (Bill, 29 Dec 2026): spawn y = start top + slab half-height.
    for (const id of ['T1', 'T2']) {
        const tutorial = catalogue.find((level) => level.id === id);
        assert.equal(tutorial.spawnDrop, false);
        assert.equal(tutorial.spawn.y, 0.5);
    }
    // Desktop game-area cap raised to 1920x1080 (Bill, 29 Dec 2026);
    // layout stays responsive below the cap.
    assert.equal(gameConfig.window.width, 1920);
    assert.equal(gameConfig.window.height, 1080);
    // Real shadows on (Bill, 29 Dec 2026): renderer shadow map,
    // sun casts with a player-following shadow camera, player and
    // blocks cast/receive.
    assert.ok(code.includes('renderer.shadowMap.enabled = true'));
    assert.ok(code.includes('THREE.PCFSoftShadowMap'));
    assert.ok(code.includes('sunlight.castShadow = true'));
    assert.ok(code.includes('sunlight.shadow.mapSize.set(2048, 2048)'));
    assert.ok(code.includes('sunlight.target.updateMatrixWorld()'));
    const player = read('public/js/newPlayer.js');
    assert.ok(player.includes('playerGraphics.castShadow = true'));
    const groundShadow = read('public/js/newGround.js');
    assert.ok(groundShadow.includes('mesh.castShadow = true'));
    assert.ok(groundShadow.includes('mesh.receiveShadow = true'));
    const spawnDefaults = gameConfig.player.spawn;
    assert.deepEqual(spawnDropForLevel(tutorialTwo, spawnDefaults),
        {heightOffset: 0, downwardVelocity: 0});
    assert.deepEqual(spawnDropForLevel(tutorialThree, spawnDefaults),
        {heightOffset: 0, downwardVelocity: 0});
    assert.deepEqual(spawnDropForLevel(levelOne, spawnDefaults),
        {heightOffset: 3, downwardVelocity: 0});
    assert.deepEqual(spawnDropForLevel(
        {...levelOne, spawnDrop: true}, spawnDefaults),
        {heightOffset: 3, downwardVelocity: 0});
    assert.deepEqual(spawnDropForLevel(
        {...levelOne, spawnDrop: {heightOffset: 5}}, spawnDefaults),
        {heightOffset: 5, downwardVelocity: 0});
    assert.deepEqual(spawnDropForLevel(
        {...levelOne, spawnDrop: {downwardVelocity: 8}}, spawnDefaults),
        {heightOffset: 3, downwardVelocity: 8});
    assert.ok(validateLevelDefinition(
        {...levelOne, spawnDrop: {heightOffset: -1}}).some(
        (error) => error.includes('spawnDrop')));
    assert.ok(validateLevelDefinition(
        {...levelOne, spawnDrop: 'yes'}).some(
        (error) => error.includes('spawnDrop')));
    // Contacts are read per physics substep (internal tick callback),
    // so a landing impulse cannot be overwritten within a slow frame.
    assert.ok(code.includes('setInternalTickCallback'));
    assert.ok(code.includes('detectCollisions(1 / 60)'));
    // Horizontal-axis spin is implemented in the motion update.
    const ground = read('public/js/newGround.js');
    assert.ok(ground.includes("motion.spin === 'x'"));
    assert.ok(ground.includes('angularX = -spinRate'));
});
