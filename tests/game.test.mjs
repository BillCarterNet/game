import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import test from 'node:test';

import {gameConfig} from '../public/js/gameConfig.js';
import {levelOne} from '../public/js/levels.js';
import {
    horizontalVelocity,
    jumpHeight,
    scoreForCompletion,
    timeToReachHeight,
} from '../public/js/playerMovement.js';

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
});

test('every consecutive jump is within the configured jump range', () => {
    const {speed, jumpVelocity} = gameConfig.player.movement;
    const gravity = gameConfig.physics.gravity;
    const maxJumpHeight = jumpHeight(jumpVelocity, gravity);

    for (let i = 1; i < levelOne.blocks.length; i++) {
        const previous = levelOne.blocks[i - 1];
        const next = levelOne.blocks[i];
        const heightGain = next.top - previous.top;
        const airTime = timeToReachHeight(jumpVelocity, gravity, heightGain);

        assert.ok(
            heightGain < maxJumpHeight,
            `block ${i + 1} is too high: gain ${heightGain}, max ${maxJumpHeight}`
        );
        assert.notEqual(airTime, null);
        assert.ok(
            edgeGap(previous, next) < airTime * speed,
            `gap before block ${i + 1} is too wide`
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

test('score rewards remaining time and penalises falls', () => {
    assert.equal(scoreForCompletion(30, 0), 300);
    assert.equal(scoreForCompletion(30, 2), 200);
    assert.equal(scoreForCompletion(1, 10), 0);
});

test('bundled Ammo.js settles the player on a block and jumps', async () => {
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
    player.setAngularFactor(new Ammo.btVector3(0, 0, 0));

    const transform = new Ammo.btTransform();
    const playerY = () => {
        player.getMotionState().getWorldTransform(transform);
        return transform.getOrigin().y();
    };

    for (let i = 0; i < 180; i++) {
        world.stepSimulation(1 / 60, 10);
    }

    assert.ok(Math.abs(playerY() - 0.5) < 0.08, `settled at y=${playerY()}`);

    player.setLinearVelocity(new Ammo.btVector3(
        0,
        gameConfig.player.movement.jumpVelocity,
        0
    ));

    let highestY = playerY();
    for (let i = 0; i < 90; i++) {
        world.stepSimulation(1 / 60, 10);
        highestY = Math.max(highestY, playerY());
    }

    assert.ok(highestY > 3.0, `jump only reached y=${highestY}`);
});
