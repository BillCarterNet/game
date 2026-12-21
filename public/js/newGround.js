// Imports
import { levels } from './levels.js';
import { gameState } from './gameState.js';
import { gameConfig } from './gameConfig.js';
import { getEnvironmentMap } from './environmentMap.js';

// Private properties
let levelGroup = null;
let levelBlocks = [];

const blockStyles = {
    start:      {color: 0x2eaf4f, friction: 1.2, restitution: 0},
    normal:     {color: 0x6b7c8d, friction: 1.2, restitution: 0},
    step:       {color: 0x9a6a3f, friction: 1.2, restitution: 0},
    narrow:     {color: 0xd9822b, friction: 1.0, restitution: 0},
    checkpoint: {color: 0x1fa8c9, friction: 1.2, restitution: 0},
    slippery:   {color: 0xbfe8ff, friction: 0.05, restitution: 0},
    bouncy:     {color: 0xb04fd6, friction: 0.5, restitution: 0.8},
    finish:     {color: 0xf2c230, friction: 1.2, restitution: 0},
};

function styleFor(block) {

    return blockStyles[block.type] || blockStyles.normal;

}

function degreesToRadians(degrees) {

    return (degrees || 0) * Math.PI / 180;

}

function surfaceHeightAt(block, position) {

    let height = block.top;

    if (block.rotationX) {
        height -= Math.tan(degreesToRadians(block.rotationX)) *
            (position.z - block.z);
    }

    if (block.rotationZ) {
        height += Math.tan(degreesToRadians(block.rotationZ)) *
            (position.x - block.x);
    }

    return height;

}

function createChequeredFaces(block) {

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 32;
    const context = canvas.getContext('2d');
    for (let row = 0; row < 4; row++) {
        for (let column = 0; column < 16; column++) {
            context.fillStyle = (row + column) % 2 ? '#111111' : '#ffffff';
            context.fillRect(column * 8, row * 8, 8, 8);
        }
    }
    const texture = new THREE.CanvasTexture(canvas);
    const material = new THREE.MeshBasicMaterial({
        map: texture,
        side: THREE.DoubleSide,
    });
    const group = new THREE.Group();
    const thickness = gameConfig.tile.thickness;
    const centreY = block.top - thickness / 2;
    // Front face (approach side, +z) and both side faces.
    const front = new THREE.Mesh(
        new THREE.PlaneGeometry(block.width, thickness), material
    );
    front.position.set(block.x, centreY, block.z + block.depth / 2 + 0.01);
    group.add(front);
    for (const side of [-1, 1]) {
        const face = new THREE.Mesh(
            new THREE.PlaneGeometry(block.depth, thickness), material
        );
        face.position.set(
            block.x + side * (block.width / 2 + 0.01), centreY, block.z
        );
        face.rotation.y = side * Math.PI / 2;
        group.add(face);
    }
    return group;

}

function createBeacon(block, color, opacity) {

    const geometry = new THREE.BoxGeometry(block.width, 12, block.depth);
    const material = new THREE.MeshBasicMaterial({
        color: color,
        transparent: true,
        opacity: opacity,
        side: THREE.DoubleSide,
        depthWrite: false,
    });
    const beacon = new THREE.Mesh(geometry, material);
    beacon.position.set(block.x, block.top + 6, block.z);
    return beacon;

}

var newGround = {

    createLevelGraphics: function() {

        const level = levels.getLevel(gameState.level);
        const thickness = gameConfig.tile.thickness;

        levelGroup = new THREE.Group();
        levelBlocks = level.blocks.map(function(block, index) {

            const style = styleFor(block);
            const geometry = new THREE.BoxGeometry(block.width, thickness, block.depth);
            const material = new THREE.MeshPhongMaterial({
                color: style.color,
                emissive: style.color,
                emissiveIntensity: 0.12,
                specular: 0xffffff,
                shininess: 90,
                envMap: getEnvironmentMap(gameState.level),
                reflectivity: 0.75,
                combine: THREE.MixOperation,
            });
            const mesh = new THREE.Mesh(geometry, material);

            mesh.position.set(block.x, block.top - (thickness / 2), block.z);
            mesh.rotation.set(
                degreesToRadians(block.rotationX),
                0,
                degreesToRadians(block.rotationZ)
            );
            mesh.castShadow = true;
            mesh.receiveShadow = true;
            mesh.userData.block = block;
            mesh.userData.blockId = block.id || `block-${index + 1}`;
            mesh.userData.userIndex = index + 1;

            const edges = new THREE.LineSegments(
                new THREE.EdgesGeometry(geometry),
                new THREE.LineBasicMaterial({color: 0x1d2733})
            );
            mesh.add(edges);
            levelGroup.add(mesh);

            let beacon = null;
            if (block.type === 'finish') {
                beacon = createBeacon(block, 0xffd23f, 0.24);
                levelGroup.add(beacon);
                levelGroup.add(createChequeredFaces(block));
            } else if (block.type === 'checkpoint') {
                beacon = createBeacon(block, 0x1fa8c9, 0.2);
                levelGroup.add(beacon);
            }

            return {
                id: mesh.userData.blockId,
                userIndex: mesh.userData.userIndex,
                definition: block,
                mesh: mesh,
                beacon: beacon,
                physicsBody: null,
                centre: {
                    x: block.x,
                    y: block.top - (thickness / 2),
                    z: block.z,
                },
            };

        });

    },

    createLevelPhysics: function() {

        const thickness = gameConfig.tile.thickness;

        levelBlocks.forEach(function(levelBlock) {

            const block = levelBlock.definition;
            const style = styleFor(block);
            const transform = new Ammo.btTransform();
            transform.setIdentity();
            transform.setOrigin(new Ammo.btVector3(
                block.x,
                block.top - (thickness / 2),
                block.z
            ));
            const rotation = new Ammo.btQuaternion(0, 0, 0, 1);
            rotation.setEulerZYX(
                degreesToRadians(block.rotationZ),
                0,
                degreesToRadians(block.rotationX)
            );
            transform.setRotation(rotation);
            Ammo.destroy(rotation);

            const motionState = new Ammo.btDefaultMotionState(transform);
            const colShape = new Ammo.btBoxShape(new Ammo.btVector3(
                block.width / 2,
                thickness / 2,
                block.depth / 2
            ));
            colShape.setMargin(0.04);

            const localInertia = new Ammo.btVector3(0, 0, 0);
            const rbInfo = new Ammo.btRigidBodyConstructionInfo(
                0,
                motionState,
                colShape,
                localInertia
            );
            const body = new Ammo.btRigidBody(rbInfo);
            body.setFriction(style.friction);
            body.setRollingFriction(0.4);
            body.setRestitution(style.restitution);
            body.setUserIndex(levelBlock.userIndex);

            levelBlock.physicsBody = body;
            levelBlock.mesh.userData.physicsBody = body;

        });

    },

    addToScene: function(scene) {

        scene.add(levelGroup);

    },

    addToPhysics: function(physicsWorld) {

        levelBlocks.forEach(function(levelBlock) {
            physicsWorld.addRigidBody(levelBlock.physicsBody);
        });

    },

    // Backwards-compatible names from the original one-platform prototype.
    createGroundGraphics: function() {

        this.createLevelGraphics();

    },

    createGroundPhysics: function() {

        this.createLevelPhysics();

    },

    setCheckpointVisited: function(blockId) {

        const match = levelBlocks.find(function(levelBlock) {
            return levelBlock.id === blockId;
        });
        if (match) {
            match.mesh.material.color.setHex(0x2eaf4f);
            match.mesh.material.emissive.setHex(0x2eaf4f);
            if (match.beacon) {
                match.beacon.material.color.setHex(0x2eaf4f);
                match.beacon.material.opacity = 0.1;
            }
        }

    },

    resetCheckpointVisuals: function() {

        levelBlocks.forEach(function(levelBlock) {
            if (levelBlock.definition.type === 'checkpoint') {
                levelBlock.mesh.material.color.setHex(0x1fa8c9);
                levelBlock.mesh.material.emissive.setHex(0x1fa8c9);
                if (levelBlock.beacon) {
                    levelBlock.beacon.material.color.setHex(0x1fa8c9);
                    levelBlock.beacon.material.opacity = 0.2;
                }
            }
        });

    },

    getBlocks: function() {

        return levelBlocks.map(function(levelBlock) {
            return levelBlock.definition;
        });

    },

    getRuntimeBlocks: function() {

        return levelBlocks.map(function(levelBlock) {
            return {
                id: levelBlock.id,
                userIndex: levelBlock.userIndex,
                type: levelBlock.definition.type,
                definition: levelBlock.definition,
                mesh: levelBlock.mesh,
                physicsBody: levelBlock.physicsBody,
                centre: {...levelBlock.centre},
            };
        });

    },

    getRuntimeBlockByUserIndex: function(userIndex) {

        const match = levelBlocks.find(function(levelBlock) {
            return levelBlock.userIndex === userIndex;
        });
        return match ? {
            id: match.id,
            userIndex: match.userIndex,
            type: match.definition.type,
            definition: match.definition,
            mesh: match.mesh,
            physicsBody: match.physicsBody,
            centre: {...match.centre},
        } : null;

    },

    getBlockAtPosition: function(position, maxHeightAboveTop) {

        if (maxHeightAboveTop === undefined) {
            maxHeightAboveTop = 1.6;
        }

        const playerHalfHeight = gameConfig.player.dimensions.height / 2;
        const feetY = position.y - playerHalfHeight;
        let bestMatch = null;

        levelBlocks.forEach(function(levelBlock) {

            const block = levelBlock.definition;
            const withinX = Math.abs(position.x - block.x) <= block.width / 2;
            const withinZ = Math.abs(position.z - block.z) <= block.depth / 2;
            const surfaceHeight = surfaceHeightAt(block, position);
            const justAboveTop =
                feetY >= surfaceHeight - 0.35 &&
                feetY <= surfaceHeight + maxHeightAboveTop;

            if (withinX && withinZ && justAboveTop) {
                if (!bestMatch || surfaceHeight > surfaceHeightAt(bestMatch, position)) {
                    bestMatch = block;
                }
            }

        });

        return bestMatch;

    },

    getBlockByType: function(type) {

        const match = levelBlocks.find(function(levelBlock) {
            return levelBlock.definition.type === type;
        });
        return match ? match.definition : null;

    },

};

export {newGround};
