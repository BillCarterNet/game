import { gameConfig } from './gameConfig.js?v=20270101-2258';

let camera = new THREE.PerspectiveCamera(

    gameConfig.camera.fov,
    (window.innerWidth)/(window.innerHeight),
    gameConfig.camera.nearClip,
    gameConfig.camera.farClip

);

camera.position.set(0, 15, 23);
let lookAtVector = new THREE.Vector3(0, 0, -7);
camera.lookAt(lookAtVector);

let gameCamera = {

    init: function() {

        camera.position.set(
            gameConfig.camera.followOffset.x,
            gameConfig.camera.followOffset.y,
            gameConfig.camera.followOffset.z
        );
        lookAtVector.set(
            gameConfig.camera.lookAhead.x,
            gameConfig.camera.lookAhead.y,
            gameConfig.camera.lookAhead.z
        );
        camera.lookAt(lookAtVector);
        return camera;

    },

    getPosVector: function() {

        return camera.position.clone();

    },

    movePosVector: function(x, y ,z) {

        camera.position.x += x;
        camera.position.y += y;
        camera.position.z += z;

    },

    getLookAtVector: function() {

        return lookAtVector.clone();

    },

    setLookAtVector: function(vector) {

        lookAtVector.copy(vector);
        camera.lookAt(lookAtVector);

    },

    follow: function(playerPosition, deltaTime, snap) {

        const offset = gameConfig.camera.followOffset;
        const desiredPosition = new THREE.Vector3(
            playerPosition.x + offset.x,
            playerPosition.y + offset.y,
            playerPosition.z + offset.z
        );
        const desiredLookAt = new THREE.Vector3(
            playerPosition.x + gameConfig.camera.lookAhead.x,
            playerPosition.y + gameConfig.camera.lookAhead.y,
            playerPosition.z + gameConfig.camera.lookAhead.z
        );

        if (snap) {
            camera.position.copy(desiredPosition);
            lookAtVector.copy(desiredLookAt);
        } else {
            // Frame-rate independent smoothing.
            const amount = 1 - Math.exp(-5 * Math.max(deltaTime, 0));
            camera.position.lerp(desiredPosition, amount);
            lookAtVector.lerp(desiredLookAt, amount);
        }

        camera.lookAt(lookAtVector);

    },

    resize: function(width, height) {

        if (width > 0 && height > 0) {
            camera.aspect = width / height;
            camera.updateProjectionMatrix();
        }

    },

    projectToScreen: function(worldPosition, width, height) {

        const projected = worldPosition.clone().project(camera);
        return {
            x: (projected.x * 0.5 + 0.5) * width,
            y: (-projected.y * 0.5 + 0.5) * height,
            normalizedX: projected.x * 0.5 + 0.5,
            normalizedY: -projected.y * 0.5 + 0.5,
            behindCamera: projected.z > 1,
        };

    },

    render: function(renderer, scene) {

        renderer.render(scene, camera);

    },
}

export {gameCamera, camera};
