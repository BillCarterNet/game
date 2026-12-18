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

    gameplayEvents: {

        // Telemetry/event thresholds only for now. These do not award points.
        // The impact threshold matches the existing health-collision impulse
        // threshold so Step 2 does not change gameplay behaviour.
        impactMinImpulse: 250,
        faceClearDominance: 0.8,
        maxRecentEvents: 50,

    },

    scoring: {

        // Step 3 playtest defaults. No gameplay event awards points yet;
        // later steps feed scoring events into public/js/scoring.js.
        comboWindowSeconds: 0.6,
        stableLandingSeconds: 0.3,
        fallPenaltyPercent: 10,
        fallPenaltyMinimum: 1000,
        varietyBonusPerDistinctType: 0,
        repeatEventFactor: 1,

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
            regenRate: 16, // per sec
            usageRate: 42, // per sec while thrusting
            cutOff: 0,
            upwardVelocity: 5.2,

        },

        movement: {

            speed: 7.5,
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
            friction: 0.65,
            rollingFriction: 0.02,

        },
    },

};

export {gameConfig};
