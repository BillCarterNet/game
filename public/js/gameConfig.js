let gameConfig = {

    build: {

        // Build identification, not a release version. Update date/time
        // (Europe/London) and step for each meaningful push so what is on
        // screen can be tracked against GitHub. Base release is the
        // preserved pre-AI release; do not bump baseVersion until Bill
        // makes another GitHub release.
        baseVersion: '0.1.0',
        baseRelease: 'v0.1-pre-ai',
        dateLabel: '21 Dec',
        timeLabel: '11:19',
        dateCompact: '20261221',
        timeCompact: '1119',
        stepLabel: 'Step 10',
        stepCompact: 'step10',

    },

    window: {

        height: 720,
        width: 1280,

    },

    camera: {

        fov: 70,
        nearClip: 0.1,
        farClip: 11609,
        followOffset: {x: 0, y: 13, z: 20},
        lookAhead: {x: 0, y: 0, z: -6},

    },

    physics: {

        gravity: -12,

    },

    gameplayEvents: {

        // Telemetry/event thresholds only for now. These do not award points.
        impactMinImpulse: 250,
        faceClearDominance: 0.8,
        maxRecentEvents: 50,

    },

    scoring: {

        // Step 3 playtest defaults.
        comboWindowSeconds: 3,
        stableLandingSeconds: 0.3,
        fallPenaltyPercent: 10,
        fallPenaltyMinimum: 1000,
        varietyBonusPerDistinctType: 0,
        repeatEventFactor: 1,

    },

    rotation: {

        // Step 6 playtest defaults: first completed rotation in a sequence,
        // plus increasing value for each additional spin before landing.
        basePoints: 100,
        incrementPerExtraRotation: 50,

    },

    awards: {

        // Step 10 playtest defaults. Face values are top/side/bottom;
        // all-six bonus is final-breakdown only, not live combo.
        facePoints: {top: 100, side: 250, bottom: 1000},
        allSixFacesBonus: 1000,
        // Normal landings should not trigger: scoring threshold is well
        // above the Step 2 impact-event telemetry threshold.
        impactMinImpulse: 750,
        impactPointsPerImpulse: 0.5,
        stableLandingSeconds: 0.3,
        stableMaxLinearSpeed: 0.5,
        stableMaxAngularSpeed: 0.5,
        // Edge landing: balanced on an edge, neither flat nor on a side.
        edgeLandingPoints: 2500,
        edgeLandingSeconds: 0.15,
        edgeMinUpDot: 0.35,
        edgeMaxUpDot: 0.9,
        edgeMaxLinearSpeed: 1.5,
        edgeMaxAngularSpeed: 1.5,

    },

    checkpoints: {

        // Step 10 playtest defaults. Bonuses are uncapped and enter the
        // combo, so they are multiplied when the combo banks.
        basePoints: 500,
        heightPointsPerUnit: 20,
        speedPointsPerUnit: 50,
        triggerHeight: 5,
        timeBonusPointsPerSecond: 500,
        goalHeightPointsPerUnit: 40,
        goalSpeedPointsPerUnit: 100,

    },

    notifications: {

        maxVisible: 6,
        mergeWindowSeconds: 0.8,
        lifetimeSeconds: 1.6,
        comboFinishedSeconds: 1.6,

    },

    respawn: {

        // Playtest default: central Respawn text while control is locked
        // out. Timer keeps running during respawn.
        lockoutSeconds: 0.8,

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
