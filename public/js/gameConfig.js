let gameConfig = {

    build: {

        // Build identification, not a release version. Update date/time
        // (Europe/London) and step for each meaningful push so what is on
        // screen can be tracked against GitHub. Base release is the
        // v0.5 release prepared 2 Jan 2027.
        baseVersion: '0.5.0',
        baseRelease: 'v0.5',
        dateLabel: '2 Jan',
        timeLabel: '17:30',
        dateCompact: '20270102',
        timeCompact: '1730',
        stepLabel: 'v0.5',
        stepCompact: 'v05',

    },

    // Maximum game-area size on desktop (the layout itself is
    // responsive below this cap; portrait phones use full height).
    // Raised from 1280x720 to 1920x1080 for now (Bill, 29 Dec 2026).
    window: {

        height: 1080,
        width: 1920,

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

        // Contributions are uncapped and enter the combo, so they
        // are multiplied when the combo banks. No base value
        // (Bill, 2 Jan 2027): distance, speed and spin only.
        heightPointsPerUnit: 100,
        speedPointsPerUnit: 50,
        spinPointsPerRadPerSec: 150,
        triggerHeight: 5,
        // Goal completion (Bill, 29 Dec 2026): whole slab inside
        // the goal's four edges, landed on it, and stationary —
        // flying/sliding through no longer completes a level.
        finalMaxSpeed: 0.5,
        finalMaxAngularSpeed: 0.5,
        finalLandingTolerance: 0.3,
        timeBonusPointsPerSecond: 500,
        // Goal centre/alignment bonuses (Bill, 29 Dec 2026),
        // replacing the goal speed bonus now completion requires
        // stationary: up to 1000 each, falling linearly to 0 at
        // 4.5 units from the goal centre / 45 degrees from square.
        goalCentreMaxPoints: 1000,
        goalCentreFalloffDistance: 4.5,
        goalAlignmentMaxPoints: 1000,
        goalAlignmentFalloffDegrees: 45,

    },

    hud: {

        // The time readout under the thrust bar is white until this
        // many seconds remain, then scales to red at zero (Bill,
        // 30 Dec 2026). Playtest default.
        timeWarningSeconds: 15,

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

        spawn: {

            // Deliberate spawn drop (Bill, 28 Dec 2026): the player
            // spawns this far above the level spawn point, so landing
            // is an impact that starts a combo. Height gives airtime
            // to react (0.17s at the old height felt too quick);
            // gravity alone reaches impact speed, so downwardVelocity
            // defaults to 0. Level start/restart only, not fall
            // respawn. Playtest defaults, debug-tunable.
            heightOffset: 3,
            downwardVelocity: 0,

        },

        thrust: {

            initial: 100,
            max: 100,
            // Playtest defaults (27 Dec 2026): each engagement costs at
            // least activationCost, including the first part of a hold;
            // thrust cannot engage below that cost. Regen is slow in
            // the air and faster in contact with a block.
            // 'velocity' sets an upward velocity floor; 'impulse' adds
            // upwardVelocity on each activation and stacks. Toggle in
            // Options > Testing or the desktop debug THRUST section.
            mode: 'impulse',
            // 16 gives six taps from a full meter (Bill, 28 Dec 2026:
            // impulse feel preferred; extra taps help six-face combos).
            activationCost: 16,
            usageRate: 42, // per sec while thrusting beyond activation
            airRegenRate: 10, // per sec
            contactRegenRate: 25, // per sec
            upwardVelocity: 5.2,

        },

        movement: {

            speed: 7.5,
            // Excess speed above the cap decays at this rate
            // instead of being erased by steering (Bill,
            // 2 Jan 2027). Toggle in Options; decay in debug
            // Tuning.
            overspeedPreservation: true,
            overspeedDecayPerSecond: 0.8,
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
