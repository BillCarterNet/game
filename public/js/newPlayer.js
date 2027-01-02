// Imports
import { levels } from './levels.js?v=20270102-1730';
import { gameState } from './gameState.js?v=20270102-1730';
import { gameConfig } from './gameConfig.js?v=20270102-1730';
import { newGround } from './newGround.js?v=20270102-1730';
import {
    createThrustState,
    horizontalVelocity,
    preservedHorizontalVelocity,
    regenerateThrust,
    updateThrust,
} from './playerMovement.js?v=20270102-1730';
import { getEnvironmentMap } from './environmentMap.js?v=20270102-1730';

// Private properties
let playerGraphics = {};
let playerPhysics = {};
let reflectionMaterial = {};

let xAxisDebug = {};
let yAxisDebug = {};
let zAxisDebug = {};

let quat = {x: 0, y: 0, z: 0, w: 1};
let mass = gameConfig.player.physics.mass;

let moveDirection = {left: 0, right: 0, forward: 0, back: 0, up: 0};
const PLAYER_ID = 'player';
const PLAYER_USER_INDEX = 0;
let groundedTimer = 0;
let thrustState = createThrustState(gameConfig.player.thrust.initial);

const STATE = {

    DISABLE_DEACTIVATION: 4

};

// Private methods
function selectedLevel() {

    return levels.getLevelById(gameState.selectedLevelId) ||
        levels.getLevel(gameState.level);

}

function spawnPosition() {

    return selectedLevel().spawn;

}

function getPlayerMaterial() {

    return new THREE.MeshPhongMaterial({

        color: 0x00b7ff,
        emissive: 0x003a55,
        emissiveIntensity: 0.35,
        specular: 0xffffff,
        shininess: 90,
        envMap: getEnvironmentMap(selectedLevel()),
        reflectivity: 0.8,
        combine: THREE.MixOperation,

    })

};

function radiansToDegrees(radians) {

    let pi = Math.PI;
    return radians * (180/pi);

};

function setVelocity(x, y, z) {

    const velocity = new Ammo.btVector3(x, y, z);
    playerPhysics.setLinearVelocity(velocity);
    Ammo.destroy(velocity);

}

let newPlayer = {

    createPlayerGraphics: function() {

        const pos = spawnPosition();
        let geometry = new THREE.BoxGeometry(
            gameConfig.player.dimensions.width,
            gameConfig.player.dimensions.height,
            gameConfig.player.dimensions.length,
        );

        reflectionMaterial = getPlayerMaterial();

        playerGraphics = new THREE.Mesh(geometry, reflectionMaterial);
        playerGraphics.castShadow = true;
        playerGraphics.receiveShadow = true;
        playerGraphics.userData.id = PLAYER_ID;
        playerGraphics.userData.userIndex = PLAYER_USER_INDEX;
        thrustState = createThrustState(gameConfig.player.thrust.initial);
        playerGraphics.thrust = thrustState.meter;
        playerGraphics.position.set(pos.x, pos.y, pos.z);

        const edges = new THREE.LineSegments(
            new THREE.EdgesGeometry(geometry),
            new THREE.LineBasicMaterial({color: 0x06324a})
        );
        playerGraphics.add(edges);

    },

    createDebugAxes: function() {

        const length = 5;

        // X Axis
        let xAxisGeometry = new THREE.Geometry();
        xAxisGeometry.vertices.push(new THREE.Vector3(length, 0, 0));
        xAxisGeometry.vertices.push(new THREE.Vector3(-length, 0, 0));
        let xAxisMaterial = new THREE.LineBasicMaterial({color: 0xff0000});
        xAxisDebug = new THREE.Line(xAxisGeometry, xAxisMaterial);

        // Y Axis
        let yAxisGeometry = new THREE.Geometry();
        yAxisGeometry.vertices.push(new THREE.Vector3(0, length, 0));
        yAxisGeometry.vertices.push(new THREE.Vector3(0, -length, 0));
        let yAxisMaterial = new THREE.LineBasicMaterial({color: 0x00ff00});
        yAxisDebug = new THREE.Line(yAxisGeometry, yAxisMaterial);

        // Z axis
        let zAxisGeometry = new THREE.Geometry();
        zAxisGeometry.vertices.push(new THREE.Vector3(0, 0, length));
        zAxisGeometry.vertices.push(new THREE.Vector3(0, 0, -length));
        let zAxisMaterial = new THREE.LineBasicMaterial({color: 0x0000ff});
        zAxisDebug = new THREE.Line(zAxisGeometry, zAxisMaterial);

    },

    addDebugAxesToPlayer: function() {

        playerGraphics.add(xAxisDebug);
        playerGraphics.add(yAxisDebug);
        playerGraphics.add(zAxisDebug);

    },

    removeDebugAxesFromPlayer: function() {

        playerGraphics.remove(xAxisDebug);
        playerGraphics.remove(yAxisDebug);
        playerGraphics.remove(zAxisDebug);

    },

    createPlayerPhysics: function() {

        const pos = spawnPosition();
        let transform = new Ammo.btTransform();
        transform.setIdentity();
        transform.setOrigin(new Ammo.btVector3(pos.x, pos.y, pos.z));
        transform.setRotation( new Ammo.btQuaternion(quat.x, quat.y, quat.z, quat.w));
        let motionState = new Ammo.btDefaultMotionState(transform);

        let colShape = new Ammo.btBoxShape(
            new Ammo.btVector3(
                gameConfig.player.dimensions.width * 0.5,
                gameConfig.player.dimensions.height * 0.5,
                gameConfig.player.dimensions.length * 0.5,
            )
        );
        colShape.setMargin(0.04);

        let localInertia = new Ammo.btVector3(0, 0, 0);
        colShape.calculateLocalInertia(mass, localInertia);

        let rbInfo = new Ammo.btRigidBodyConstructionInfo(mass, motionState, colShape, localInertia);
        playerPhysics = new Ammo.btRigidBody(rbInfo);

        playerPhysics.setFriction(gameConfig.player.physics.friction);
        playerPhysics.setRollingFriction(gameConfig.player.physics.rollingFriction);
        // Ammo combines restitution by multiplying the two bodies, so the
        // player needs a high value for bouncy blocks to have any effect.
        // Ordinary blocks have zero restitution and therefore do not bounce.
        playerPhysics.setRestitution(0.85);
        playerPhysics.setDamping(0.02, 0.12);
        playerPhysics.setActivationState(STATE.DISABLE_DEACTIVATION);
        playerPhysics.setUserIndex(PLAYER_USER_INDEX);

        // Allow the slab to tip and roll. In particular, moving its centre
        // of gravity beyond a platform edge should let gravity take over.
        const angularFactor = new Ammo.btVector3(1, 1, 1);
        playerPhysics.setAngularFactor(angularFactor);
        Ammo.destroy(angularFactor);

        playerPhysics.setCcdMotionThreshold(0.5);
        playerPhysics.setCcdSweptSphereRadius(1.2);

        playerGraphics.userData.physicsBody = playerPhysics;

    },

    // Point the persistent player material at a newly loaded level's
    // environment cubemap. The old cubemap is disposed by
    // environmentMap.js, so this must run before rendering the new level.
    setEnvironmentForLevel: function(level) {

        if (reflectionMaterial && reflectionMaterial.envMap !== undefined) {
            reflectionMaterial.envMap = getEnvironmentMap(level);
            reflectionMaterial.needsUpdate = true;
        }

    },

    addToScene: function(scene) {

        scene.add(playerGraphics);

    },

    addToPhysics: function(physicsWorld) {

        physicsWorld.addRigidBody(playerPhysics);

    },

    addToRigidBodies: function(rigidBodies) {

        rigidBodies.push(playerGraphics);

    },

    isGrounded: function() {

        return groundedTimer > 0;

    },

    move: function(deltaTime) {

        const currentVelocity = playerPhysics.getLinearVelocity();
        const current = {
            x: currentVelocity.x(),
            y: currentVelocity.y(),
            z: currentVelocity.z(),
        };

        groundedTimer = Math.max(0, groundedTimer - deltaTime);

        // Only count the player as grounded when their centre is close to
        // the block surface. This is used for checkpoints and for damping
        // movement when the player lets go of the direction keys.
        const supportingBlock = newGround.getBlockAtPosition(
            playerGraphics.position,
            0.35
        );
        if (supportingBlock && current.y <= 1.0) {
            groundedTimer = 0.12;
        }

        const target = horizontalVelocity(
            moveDirection,
            gameConfig.player.movement.speed
        );
        const hasHorizontalInput =
            moveDirection.left || moveDirection.right ||
            moveDirection.forward || moveDirection.back;

        // Steering sets velocity up to the movement cap; excess
        // speed from slopes/drops is preserved and decays slowly
        // when speed preservation is on (Options toggle).
        const next = preservedHorizontalVelocity(
            current, target,
            {
                hasInput: hasHorizontalInput,
                grounded: groundedTimer > 0,
                slippery: supportingBlock?.type === 'slippery',
                slopeDegrees: supportingBlock ? Math.hypot(
                    supportingBlock.rotationX ?? 0,
                    supportingBlock.rotationZ ?? 0) : 0,
                deltaTime,
            },
            gameConfig.player.movement
        );
        const nextX = next.x;
        const nextZ = next.z;
        let nextY = current.y;

        const thrustResult = updateThrust(
            thrustState,
            {held: moveDirection.up, upwardVelocity: current.y},
            deltaTime,
            gameConfig.player.thrust
        );
        nextY = thrustResult.upwardVelocity;
        playerGraphics.thrust = thrustState.meter;

        setVelocity(nextX, nextY, nextZ);

    },

    reset: function(position, resetThrust, downwardVelocity = 0) {

        const pos = position || spawnPosition();
        const transform = new Ammo.btTransform();
        transform.setIdentity();
        transform.setOrigin(new Ammo.btVector3(pos.x, pos.y, pos.z));
        transform.setRotation(new Ammo.btQuaternion(0, 0, 0, 1));

        playerPhysics.setWorldTransform(transform);
        const motionState = playerPhysics.getMotionState();
        if (motionState) {
            motionState.setWorldTransform(transform);
        }
        Ammo.destroy(transform);

        playerPhysics.clearForces();
        setVelocity(0, -Math.max(0, downwardVelocity || 0), 0);
        const angularVelocity = new Ammo.btVector3(0, 0, 0);
        playerPhysics.setAngularVelocity(angularVelocity);
        Ammo.destroy(angularVelocity);
        playerPhysics.activate(true);

        playerGraphics.position.set(pos.x, pos.y, pos.z);
        playerGraphics.quaternion.set(0, 0, 0, 1);
        groundedTimer = 0;
        moveDirection = {left: 0, right: 0, forward: 0, back: 0, up: 0};
        thrustState.held = false;
        thrustState.engaged = false;
        thrustState.paidBurnSeconds = 0;

        if (resetThrust) {
            thrustState.meter = gameConfig.player.thrust.initial;
        }
        playerGraphics.thrust = thrustState.meter;

    },

    stop: function() {

        moveDirection = {left: 0, right: 0, forward: 0, back: 0, up: 0};
        thrustState.held = false;
        thrustState.engaged = false;
        thrustState.paidBurnSeconds = 0;
        const currentVelocity = playerPhysics.getLinearVelocity();
        setVelocity(0, Math.min(0, currentVelocity.y()), 0);

    },

    getThrust: function () {

        return playerGraphics.thrust;

    },

    restoreThrust: function () {
        thrustState.meter = gameConfig.player.thrust.initial;
        playerGraphics.thrust = thrustState.meter;
    },

    regenThrust: function (deltaTime) {

        playerGraphics.thrust = regenerateThrust(
            thrustState,
            {grounded: groundedTimer > 0},
            deltaTime,
            gameConfig.player.thrust
        );

    },

    getMoveDirection: function () {

        return {

            left: moveDirection.left,
            right: moveDirection.right,
            forward: moveDirection.forward,
            back: moveDirection.back,
            up: moveDirection.up,

        }

    },

    getId: function() {

        return PLAYER_ID;

    },

    getUserIndex: function() {

        return PLAYER_USER_INDEX;

    },

    getLinearVelocity: function() {

        const velocity = playerPhysics.getLinearVelocity();
        return {x: velocity.x(), y: velocity.y(), z: velocity.z()};

    },

    getAngularVelocity: function() {

        const velocity = playerPhysics.getAngularVelocity();
        return {x: velocity.x(), y: velocity.y(), z: velocity.z()};

    },

    getSpeed: function() {

        const velocity = this.getLinearVelocity();
        return Math.hypot(velocity.x, velocity.y, velocity.z);

    },

    getPosVector: function() {

        return new THREE.Vector3(

            playerGraphics.position.x,
            playerGraphics.position.y,
            playerGraphics.position.z,

        );

    },

    getRotQuaternion: function() {

        return new THREE.Quaternion(

            playerGraphics.quaternion.x,
            playerGraphics.quaternion.y,
            playerGraphics.quaternion.z,
            playerGraphics.quaternion.w,

        );

    },

    getEulerAngles: function() {

        return {

            x: radiansToDegrees(playerGraphics.rotation.x),
            y: radiansToDegrees(playerGraphics.rotation.y),
            z: radiansToDegrees(playerGraphics.rotation.z),

        };

    },

    setMoveDirectionLeft: function(left) {

        moveDirection.left = left;

    },

    setMoveDirectionRight: function(right) {

        moveDirection.right = right;

    },

    setMoveDirectionForward: function(forward) {

        moveDirection.forward = forward;

    },

    setMoveDirectionBack: function(back) {

        moveDirection.back = back;

    },

    setMoveDirectionUp: function(up) {

        moveDirection.up = up;

    },

};

export {newPlayer};
