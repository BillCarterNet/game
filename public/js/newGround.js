// Level geometry/physics with repeatable load/unload.
//
// loadLevel(level, scene, physicsWorld) builds a level's Three.js group
// and Ammo bodies and adds both; unloadLevel(scene, physicsWorld) removes
// and disposes everything that load created (geometries, materials,
// chequered canvas texture, Ammo bodies/shapes/motion states/construction
// info and temporary vectors/transforms). The environment cubemap is owned
// by environmentMap.js and is deliberately not disposed here.
//
// The factory form lets tests inject fake THREE/Ammo/document objects and
// prove load -> unload -> load repeatedly without a browser.

import { levels } from './levels.js?v=20270102-1639';
import { gameState } from './gameState.js?v=20270102-1639';
import { gameConfig } from './gameConfig.js?v=20270102-1639';
import { getEnvironmentMap } from './environmentMap.js?v=20270102-1639';
import { disposeResources } from './skybox.js?v=20270102-1639';

const blockStyles = {
    start:      {color: 0x2eaf4f, friction: 1.2, restitution: 0},
    normal:     {color: 0x6b7c8d, friction: 1.2, restitution: 0},
    step:       {color: 0x9a6a3f, friction: 1.2, restitution: 0},
    narrow:     {color: 0xd9822b, friction: 1.0, restitution: 0},
    checkpoint: {color: 0x1fa8c9, friction: 1.2, restitution: 0},
    slippery:   {color: 0xbfe8ff, friction: 0.05, restitution: 0},
    bouncy:     {color: 0xb04fd6, friction: 0.5, restitution: 0.8},
    moving:     {color: 0xff7a1a, friction: 1.2, restitution: 0},
    finish:     {color: 0xf2c230, friction: 1.2, restitution: 0},
};

function styleFor(block) {
    return blockStyles[block.type] || blockStyles.normal;
}

function degreesToRadians(degrees) {
    return (degrees || 0) * Math.PI / 180;
}

function surfaceHeightAt(block, position) {
    // Clamp the slope: at a full 90 degrees (E3's wall) tan explodes
    // and contact matching breaks. Beyond ~80 degrees the block is
    // effectively a wall; its top edge is what matters.
    const slope = (degrees) => Math.tan(degreesToRadians(
        Math.max(-80, Math.min(80, degrees || 0))));
    let height = block.top;
    if (block.rotationX) {
        height -= slope(block.rotationX) * (position.z - block.z);
    }
    if (block.rotationZ) {
        height += slope(block.rotationZ) * (position.x - block.x);
    }
    return height;
}

// Tapered block (Bill, 2 Jan 2027): width at the near (+z) end,
// widthFar at the far (-z) end. Physics is a convex hull of the
// eight corners, so the slab really falls off the narrowing sides.
function widthAtZ(block, z) {
    if (!block.widthFar) return block.width;
    const t = Math.max(0, Math.min(1,
        (block.z + block.depth / 2 - z) / block.depth));
    return block.width + (block.widthFar - block.width) * t;
}

function taperedCorners(block, thickness) {
    const near = block.width / 2;
    const far = (block.widthFar || block.width) / 2;
    const hd = block.depth / 2;
    const ht = thickness / 2;
    // xFar shifts the far end sideways: a diagonal bridge from
    // one side of the start to the other side of the goal.
    const fx = block.xFar || 0;
    return [
        [-near, ht, hd], [near, ht, hd],
        [fx + far, ht, -hd], [fx - far, ht, -hd],
        [-near, -ht, hd], [near, -ht, hd],
        [fx + far, -ht, -hd], [fx - far, -ht, -hd],
    ];
}

function centreXAtZ(block, z) {
    if (!block.xFar) return block.x;
    const t = Math.max(0, Math.min(1,
        (block.z + block.depth / 2 - z) / block.depth));
    return block.x + block.xFar * t;
}

function taperedGeometry(THREE, block, thickness) {
    const c = taperedCorners(block, thickness);
    const faces = [
        [0, 1, 2, 3], [5, 4, 7, 6], [4, 0, 3, 7],
        [1, 5, 6, 2], [4, 5, 1, 0], [3, 2, 6, 7],
    ];
    const positions = [];
    for (const [a, b, cc, d] of faces) {
        for (const i of [a, b, cc, a, cc, d]) positions.push(...c[i]);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position',
        new THREE.Float32BufferAttribute(positions, 3));
    geometry.computeVertexNormals();
    return geometry;
}

function createNewGround(dependencies = {}) {
    const three = () => dependencies.THREE || globalThis.THREE;
    const ammo = () => dependencies.Ammo || globalThis.Ammo;
    const documentRef = () => dependencies.document || globalThis.document;
    const config = dependencies.gameConfig || gameConfig;
    const environmentMapFor = dependencies.getEnvironmentMap ||
        getEnvironmentMap;

    let levelGroup = null;
    let levelBlocks = [];
    let loadedLevel = null;
    let addedToScene = null;
    let addedToPhysicsWorld = null;

    function createChequeredFaces(block) {
        const THREE = three();
        const canvas = documentRef().createElement('canvas');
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
        const thickness = config.tile.thickness;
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
        const THREE = three();
        const geometry = new THREE.BoxGeometry(block.width, 12, block.depth);
        const material = new THREE.MeshBasicMaterial({
            color: color,
            transparent: true,
            opacity: opacity,
            side: THREE.DoubleSide,
            depthWrite: false,
        });
        const beacon = new THREE.Mesh(geometry, material);
        // Bottom face lifted just clear of the block top: coplanar
        // faces stripe (seen on the gold goal top, 29 Dec 2026).
        beacon.position.set(block.x, block.top + 6.02, block.z);
        return beacon;
    }

    function createLevelGraphics(level) {
        const THREE = three();
        const thickness = config.tile.thickness;
        const envMap = environmentMapFor(level);

        levelGroup = new THREE.Group();
        levelBlocks = level.blocks.map(function(block, index) {
            const style = styleFor(block);
            const geometry = block.widthFar ?
                taperedGeometry(THREE, block, thickness) :
                new THREE.BoxGeometry(
                    block.width, thickness, block.depth);
            const material = new THREE.MeshPhongMaterial({
                color: style.color,
                emissive: style.color,
                emissiveIntensity: 0.12,
                specular: 0xffffff,
                shininess: 90,
                envMap: envMap,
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
                physicsResources: null,
                centre: {
                    x: block.x,
                    y: block.top - (thickness / 2),
                    z: block.z,
                },
            };
        });
    }

    function createLevelPhysics() {
        const Ammo = ammo();
        const thickness = config.tile.thickness;

        levelBlocks.forEach(function(levelBlock) {
            const block = levelBlock.definition;
            const style = styleFor(block);
            const origin = new Ammo.btVector3(
                block.x,
                block.top - (thickness / 2),
                block.z
            );
            const transform = new Ammo.btTransform();
            transform.setIdentity();
            transform.setOrigin(origin);
            const rotation = new Ammo.btQuaternion(0, 0, 0, 1);
            rotation.setEulerZYX(
                degreesToRadians(block.rotationZ),
                0,
                degreesToRadians(block.rotationX)
            );
            transform.setRotation(rotation);
            Ammo.destroy(rotation);

            const motionState = new Ammo.btDefaultMotionState(transform);
            const halfExtents = new Ammo.btVector3(
                block.width / 2,
                thickness / 2,
                block.depth / 2
            );
            let colShape;
            if (block.widthFar &&
                typeof Ammo.btConvexHullShape === 'function') {
                colShape = new Ammo.btConvexHullShape();
                for (const [x, y, z] of taperedCorners(block, thickness)) {
                    const point = new Ammo.btVector3(x, y, z);
                    colShape.addPoint(point, true);
                    Ammo.destroy(point);
                }
            } else {
                colShape = new Ammo.btBoxShape(halfExtents);
            }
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
            if (block.motion) {
                // Kinematic: moved by updateMotion each frame; friction
                // carries a standing player via the set velocities.
                if (typeof body.setCollisionFlags === 'function') {
                    const flags = typeof body.getCollisionFlags === 'function' ?
                        body.getCollisionFlags() : 0;
                    body.setCollisionFlags(flags | 2); // CF_KINEMATIC_OBJECT
                }
                if (typeof body.setActivationState === 'function') {
                    body.setActivationState(4); // DISABLE_DEACTIVATION
                }
            }

            levelBlock.physicsBody = body;
            levelBlock.physicsResources = {
                body,
                constructionInfo: rbInfo,
                motionState,
                shape: colShape,
                transform,
                origin,
                halfExtents,
                localInertia,
            };
            levelBlock.mesh.userData.physicsBody = body;
        });
    }

    function destroyPhysicsResources(resources) {
        if (!resources) return;
        const Ammo = ammo();
        // Body first, then the objects it referenced, then temporaries.
        for (const key of ['body', 'constructionInfo', 'motionState',
            'shape', 'transform', 'origin', 'halfExtents', 'localInertia']) {
            if (resources[key]) {
                Ammo.destroy(resources[key]);
                resources[key] = null;
            }
        }
    }

    function unloadLevel(scene, physicsWorld) {
        if (!loadedLevel && !levelGroup && levelBlocks.length === 0) {
            return false;
        }
        const world = physicsWorld || addedToPhysicsWorld;
        for (const levelBlock of levelBlocks) {
            if (world && levelBlock.physicsBody &&
                typeof world.removeRigidBody === 'function') {
                world.removeRigidBody(levelBlock.physicsBody);
            }
            destroyPhysicsResources(levelBlock.physicsResources);
            levelBlock.physicsBody = null;
            levelBlock.physicsResources = null;
            if (levelBlock.mesh) {
                levelBlock.mesh.userData.physicsBody = null;
            }
        }
        const targetScene = scene || addedToScene;
        if (levelGroup) {
            if (targetScene && typeof targetScene.remove === 'function') {
                targetScene.remove(levelGroup);
            } else if (levelGroup.parent &&
                typeof levelGroup.parent.remove === 'function') {
                levelGroup.parent.remove(levelGroup);
            }
            // Disposes block/edge/beacon/chequered geometries, materials
            // and the chequered canvas texture. envMap is shared and owned
            // by environmentMap.js, so it is not disposed here.
            disposeResources(levelGroup);
        }
        levelGroup = null;
        levelBlocks = [];
        loadedLevel = null;
        addedToScene = null;
        addedToPhysicsWorld = null;
        return true;
    }

    function loadLevel(level, scene, physicsWorld) {
        if (!level || !Array.isArray(level.blocks)) {
            throw new Error(
                `Cannot load unknown level: ${level && level.id || level}`);
        }
        unloadLevel(scene, physicsWorld);
        createLevelGraphics(level);
        createLevelPhysics();
        loadedLevel = level;
        if (scene) {
            scene.add(levelGroup);
            addedToScene = scene;
        }
        if (physicsWorld) {
            levelBlocks.forEach(function(levelBlock) {
                physicsWorld.addRigidBody(levelBlock.physicsBody);
            });
            addedToPhysicsWorld = physicsWorld;
        }
        return level;
    }

    function runtimeBlock(levelBlock) {
        return {
            id: levelBlock.id,
            userIndex: levelBlock.userIndex,
            type: levelBlock.definition.type,
            definition: levelBlock.definition,
            mesh: levelBlock.mesh,
            physicsBody: levelBlock.physicsBody,
            centre: {...levelBlock.centre},
        };
    }

    return {
        loadLevel,
        unloadLevel,
        isLoaded: () => loadedLevel !== null,
        getLoadedLevel: () => loadedLevel,
        getLoadedLevelId: () => loadedLevel ? loadedLevel.id : null,
        getLevelGroup: () => levelGroup,

        // Backwards-compatible split creation names. New code should use
        // loadLevel/unloadLevel so disposal is always paired.
        createLevelGraphics: function(level) {
            const resolved = level ||
                levels.getLevelById(gameState.selectedLevelId) ||
                levels.getLevel(gameState.level);
            unloadLevel();
            createLevelGraphics(resolved);
            loadedLevel = resolved;
        },
        createLevelPhysics: function() {
            createLevelPhysics();
        },
        addToScene: function(scene) {
            if (levelGroup && scene && addedToScene !== scene) {
                scene.add(levelGroup);
                addedToScene = scene;
            }
        },
        addToPhysics: function(physicsWorld) {
            if (physicsWorld && addedToPhysicsWorld !== physicsWorld) {
                levelBlocks.forEach(function(levelBlock) {
                    physicsWorld.addRigidBody(levelBlock.physicsBody);
                });
                addedToPhysicsWorld = physicsWorld;
            }
        },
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
            return levelBlocks.map(runtimeBlock);
        },

        getRuntimeBlockByUserIndex: function(userIndex) {
            const match = levelBlocks.find(function(levelBlock) {
                return levelBlock.userIndex === userIndex;
            });
            return match ? runtimeBlock(match) : null;
        },

        // Advance moving blocks to elapsedSeconds (level clock). Motion
        // is a pure function of time, so resets/respawns stay in phase.
        // Lateral: motion {axis:'x'|'z', amplitude, periodSeconds, phase}
        // Spin:    motion {spin:'x'|'y'|'z', periodSeconds, phase}
        // Spin 'x' is a horizontal axis across the level: the angle is
        // negated so the top of the block moves towards the finish
        // (-z) and carries a rider forwards over the top.
        updateMotion: function(elapsedSeconds) {
            const Ammo = ammo();
            for (const levelBlock of levelBlocks) {
                const block = levelBlock.definition;
                if (!block.motion) continue;
                const motion = block.motion;
                const period = motion.periodSeconds || 6;
                const phase = (motion.phase || 0) +
                    (elapsedSeconds / period) * Math.PI * 2;
                const spinRate = Math.PI * 2 / period;
                let x = block.x, z = block.z;
                let pitch = 0, yaw = 0, roll = 0;
                let vx = 0, vz = 0;
                let angularX = 0, angularY = 0, angularZ = 0;
                if (motion.spin === 'x') {
                    pitch = -phase;
                    angularX = -spinRate;
                } else if (motion.spin === 'y') {
                    yaw = phase;
                    angularY = spinRate;
                } else if (motion.spin === 'z') {
                    roll = phase;
                    angularZ = spinRate;
                } else {
                    const offset = Math.sin(phase) * (motion.amplitude || 0);
                    const speed = Math.cos(phase) * (motion.amplitude || 0) *
                        Math.PI * 2 / period;
                    if (motion.axis === 'z') { z += offset; vz = speed; }
                    else { x += offset; vx = speed; }
                }
                const y = block.top - (config.tile.thickness / 2);
                levelBlock.centre = {x, y, z};
                if (levelBlock.mesh) {
                    levelBlock.mesh.position.set(x, y, z);
                    levelBlock.mesh.rotation.set(
                        degreesToRadians(block.rotationX) + pitch, yaw,
                        degreesToRadians(block.rotationZ) + roll);
                }
                const body = levelBlock.physicsBody;
                if (body && Ammo && typeof Ammo.btTransform === 'function') {
                    const transform = new Ammo.btTransform();
                    transform.setIdentity();
                    const origin = new Ammo.btVector3(x, y, z);
                    transform.setOrigin(origin);
                    const rotation = new Ammo.btQuaternion(0, 0, 0, 1);
                    if (typeof rotation.setEulerZYX === 'function') {
                        rotation.setEulerZYX(
                            degreesToRadians(block.rotationZ) + roll, yaw,
                            degreesToRadians(block.rotationX) + pitch);
                    }
                    transform.setRotation(rotation);
                    const motionState = typeof body.getMotionState === 'function' ?
                        body.getMotionState() : null;
                    if (motionState &&
                        typeof motionState.setWorldTransform === 'function') {
                        motionState.setWorldTransform(transform);
                    }
                    if (typeof body.setWorldTransform === 'function') {
                        body.setWorldTransform(transform);
                    }
                    if (typeof body.setLinearVelocity === 'function') {
                        const velocity = new Ammo.btVector3(vx, 0, vz);
                        body.setLinearVelocity(velocity);
                        Ammo.destroy(velocity);
                    }
                    if (typeof body.setAngularVelocity === 'function') {
                        const angular = new Ammo.btVector3(
                            angularX, angularY, angularZ);
                        body.setAngularVelocity(angular);
                        Ammo.destroy(angular);
                    }
                    Ammo.destroy(rotation);
                    Ammo.destroy(origin);
                    Ammo.destroy(transform);
                }
            }
        },

        getBlockAtPosition: function(position, maxHeightAboveTop) {
            if (maxHeightAboveTop === undefined) {
                maxHeightAboveTop = 1.6;
            }
            const playerHalfHeight = config.player.dimensions.height / 2;
            const feetY = position.y - playerHalfHeight;
            let bestMatch = null;
            levelBlocks.forEach(function(levelBlock) {
                const block = levelBlock.definition;
                const centre = levelBlock.centre || block;
                const withinX = Math.abs(position.x -
                    centreXAtZ(block, position.z)) <=
                    widthAtZ(block, position.z) / 2;
                const withinZ = Math.abs(position.z - centre.z) <= block.depth / 2;
                const surfaceHeight = surfaceHeightAt(block, position);
                const justAboveTop =
                    feetY >= surfaceHeight - 0.35 &&
                    feetY <= surfaceHeight + maxHeightAboveTop;
                if (withinX && withinZ && justAboveTop) {
                    if (!bestMatch ||
                        surfaceHeight > surfaceHeightAt(bestMatch, position)) {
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
}

const newGround = createNewGround();

export {createNewGround, newGround};
