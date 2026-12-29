// Small pure helpers, kept separate from Ammo.js so the basic movement
// arithmetic can be tested in Node without a browser.

function horizontalVelocity(moveDirection, speed) {

    const x = moveDirection.right - moveDirection.left;
    const z = moveDirection.back - moveDirection.forward;
    const length = Math.hypot(x, z);

    if (length === 0) {
        return {x: 0, z: 0};
    }

    // Preserve analogue magnitude up to full speed. Keyboard input and
    // diagonal joystick input can exceed a unit vector, so cap those at
    // the same maximum speed as a single direction key.
    const scale = Math.min(1, 1 / length);

    return {
        x: x * scale * speed,
        z: z * scale * speed,
    };

}

function thrustDurationSeconds(thrust) {

    const usableThrust = Math.max(0, thrust.initial);
    return thrust.usageRate > 0 ? usableThrust / thrust.usageRate : Infinity;

}

function thrustHeightGain(thrust) {

    // Approximate: the game holds the player at upwardVelocity while thrust
    // remains, ignoring the short time taken to reach that velocity.
    return thrust.upwardVelocity * thrustDurationSeconds(thrust);

}

function scoreForCompletion(timeRemainingSeconds) {

    return Math.max(0, Math.round(timeRemainingSeconds * 10));

}

// Velocity-set thrust with a minimum activation cost. A tap and a hold
// both spend the activation cost up front; that cost includes the first
// activationCost / usageRate seconds of burn, after which a continued
// hold drains at usageRate. Releasing forfeits any unused paid burn, and
// thrust cannot engage at all below the activation cost, which gives the
// empty lockout without a separate state. In velocity mode, pressing
// while already rising at or above the thrust velocity neither engages
// nor charges. In impulse mode each activation instead adds
// upwardVelocity to the current upward velocity, so taps stack; a
// continued hold still sustains the velocity floor while it drains.
function createThrustState(meter) {
    return {
        meter,
        held: false,
        engaged: false,
        paidBurnSeconds: 0,
    };
}

function updateThrust(state, input, deltaTime, thrust) {
    const held = Boolean(input.held);
    let thrusting = false;

    let activated = false;
    if (held && !state.held) {
        const canEngage =
            state.meter >= thrust.activationCost &&
            (thrust.mode === 'impulse' ||
                input.upwardVelocity < thrust.upwardVelocity);
        if (canEngage) {
            state.meter -= thrust.activationCost;
            state.engaged = true;
            activated = true;
            state.paidBurnSeconds = thrust.usageRate > 0 ?
                thrust.activationCost / thrust.usageRate : Infinity;
        }
    }

    if (!held) {
        state.engaged = false;
        state.paidBurnSeconds = 0;
    }

    if (held && state.engaged) {
        if (state.paidBurnSeconds > 0) {
            state.paidBurnSeconds = Math.max(
                0,
                state.paidBurnSeconds - deltaTime
            );
            thrusting = true;
        } else if (state.meter > 0) {
            state.meter = Math.max(
                0,
                state.meter - thrust.usageRate * deltaTime
            );
            thrusting = true;
            if (state.meter <= 0) {
                state.engaged = false;
            }
        } else {
            state.engaged = false;
        }
    }

    state.held = held;
    let upwardVelocity = input.upwardVelocity;
    if (thrusting && activated && thrust.mode === 'impulse') {
        upwardVelocity = input.upwardVelocity + thrust.upwardVelocity;
    } else if (thrusting) {
        upwardVelocity = Math.max(
            input.upwardVelocity,
            thrust.upwardVelocity
        );
    }
    return {thrusting, upwardVelocity};
}

function regenerateThrust(state, input, deltaTime, thrust) {
    if (state.engaged) {
        return state.meter;
    }
    const rate = input.grounded ?
        thrust.contactRegenRate : thrust.airRegenRate;
    state.meter = Math.min(
        thrust.max,
        state.meter + rate * deltaTime
    );
    return state.meter;
}

export {
    horizontalVelocity,
    thrustDurationSeconds,
    thrustHeightGain,
    scoreForCompletion,
    createThrustState,
    updateThrust,
    regenerateThrust,
};
