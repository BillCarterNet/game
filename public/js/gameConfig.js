let gameConfig = {

    window: {

        height: 720,
        width: 1280,

    },

    camera: {

        fov: 70,
        nearClip: 0.1,
        farClip: 10001,
        followOffset: {x: 0, y: 13, z: 20},
        lookAhead: {x: 0, y: 0, z: -6},

    },

    physics: {

        gravity: -12,

    },

    tile: {

        width: 5,
        height: {

            normal: 1,
            block: 10,
        },

        length: 5,
        thickness: 2,

    },

    player: {

        health: {

            initial: 100,
            max: 100,
            regenRate: 10, // per sec
            collisionHealthLoss: 10,

        },

        thrust: {

            initial: 100,
            max: 100,
            regenRate: 18, // per sec
            usageRate: 38, // per sec while thrusting
            cutOff: 5,
            upwardVelocity: 4.5,

        },

        movement: {

            speed: 7.5,
            jumpVelocity: 8.2,
            fallY: -14,
            fallTimePenaltySeconds: 5,

        },

        dimensions: {

            width: 3,
            height: 1,
            length: 3,

        },

        physics: {

            mass: 100,
            friction: 0.8,
            rollingFriction: 0.1,

        },
    },

};

export {gameConfig};
