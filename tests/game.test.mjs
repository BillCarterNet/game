import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

import {gameConfig} from '../public/js/gameConfig.js';
import {levelOne} from '../public/js/levels.js';
import {
    horizontalVelocity,
    scoreForCompletion,
    thrustDurationSeconds,
    thrustHeightGain,
} from '../public/js/playerMovement.js';
import {
    classifyFace,
    createGameplayEventTracker,
} from '../public/js/gameplayEvents.js';

const require = createRequire(import.meta.url);
const AmmoFactory = require('../public/js/lib/ammo.js');

function edgeGap(a, b) {
    const dx = Math.max(0, Math.abs(a.x - b.x) - ((a.width + b.width) / 2));
    const dz = Math.max(0, Math.abs(a.z - b.z) - ((a.depth + b.depth) / 2));
    return Math.hypot(dx, dz);
}

test('level one has one start, checkpoint and finish', () => {
    const count = (type) => levelOne.blocks.filter((block) => block.type === type).length;

    assert.equal(count('start'), 1);
    assert.equal(count('checkpoint'), 1);
    assert.equal(count('finish'), 1);
    assert.equal(levelOne.blocks[0].type, 'start');
    assert.equal(levelOne.blocks.at(-1).type, 'finish');
    assert.ok(levelOne.timeLimitSeconds > 0);

    const angled = levelOne.blocks.filter(
        (block) => block.rotationX || block.rotationZ
    );
    assert.ok(angled.length >= 5, 'expected several angled platform blocks');
    for (const type of ['start', 'checkpoint', 'finish']) {
        const block = levelOne.blocks.find((candidate) => candidate.type === type);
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

    for (let i = 1; i < levelOne.blocks.length; i++) {
        const previous = levelOne.blocks[i - 1];
        const next = levelOne.blocks[i];
        const heightGain = next.top - previous.top;

        assert.ok(
            heightGain < heightGainAvailable,
            `block ${i + 1} is too high: gain ${heightGain}, ` +
                `thrust height ${heightGainAvailable}`
        );
        assert.ok(
            edgeGap(previous, next) < duration * speed,
            `gap before block ${i + 1} is too wide for the thrust duration`
        );
    }
});

test('diagonal movement is normalised to the configured speed', () => {
    const velocity = horizontalVelocity(
        {left: 0, right: 1, forward: 1, back: 0, up: 0},
        gameConfig.player.movement.speed
    );

    assert.ok(Math.abs(Math.hypot(velocity.x, velocity.z) -
        gameConfig.player.movement.speed) < 0.000001);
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
        0.000001);
});

test('score rewards remaining time and penalises falls', () => {
    assert.equal(scoreForCompletion(30, 0), 300);
    assert.equal(scoreForCompletion(30, 2), 200);
    assert.equal(scoreForCompletion(1, 10), 0);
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
    const ids = levelOne.blocks.map((block) => block.id);
    assert.ok(ids.every(Boolean));
    assert.equal(new Set(ids).size, ids.length);
    assert.equal(ids[0], 'start');
    assert.ok(ids.includes('checkpoint-1'));
    assert.equal(ids.at(-1), 'finish');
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
