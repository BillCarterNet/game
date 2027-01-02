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

// Overspeed preservation (Bill, 2 Jan 2027): joystick input used to
// set horizontal velocity directly to the target, capped at the
// movement speed, erasing any extra speed a slope or drop had given
// the slab the moment the player steered; letting go while grounded
// damped it away. With preservation on, behaviour below the cap is
// identical, but excess speed above the cap decays slowly towards
// the target instead of snapping to it, so slopes and drops build
// real speed and steering bends it rather than cancelling it.
// Toggleable in Options for playtest comparison.
function preservedHorizontalVelocity(current, target, input, movement) {
    const cap = movement.speed;
    const speed = Math.hypot(current.x, current.z);
    if (!movement.overspeedPreservation) {
        if (input.hasInput) return {x: target.x, z: target.z};
        if (input.grounded) {
            const damping = Math.exp(-7 * input.deltaTime);
            return {x: current.x * damping, z: current.z * damping};
        }
        return {x: current.x, z: current.z};
    }
    const decay = Math.exp(
        -(movement.overspeedDecayPerSecond ?? 0.8) * input.deltaTime);
    // On a slope or a slippery surface the ground itself is meant
    // to move the slab (Bill's T4 chute, 2 Jan 2027): hands-off
    // damping below the cap was cancelling gravity's acceleration
    // before speed could build, and steering snapped velocity to
    // the target each frame. There, preserve velocity hands-off
    // and only blend excess speed back towards the target.
    const surfaceDriven = input.grounded &&
        (input.slippery || (input.slopeDegrees ?? 0) >= 10);
    if (input.hasInput) {
        const exceedingTarget = speed > cap || (surfaceDriven &&
            (current.x * target.x + current.z * target.z >
                target.x * target.x + target.z * target.z));
        if (!exceedingTarget) return {x: target.x, z: target.z};
        return {
            x: target.x + (current.x - target.x) * decay,
            z: target.z + (current.z - target.z) * decay,
        };
    }
    if (input.grounded) {
        if (surfaceDriven) return {x: current.x, z: current.z};
        if (speed <= cap) {
            const damping = Math.exp(-7 * input.deltaTime);
            return {x: current.x * damping, z: current.z * damping};
        }
        // Hands off on a slope: bleed only the excess, so gravity
        // can keep feeding speed instead of damping cancelling it.
        const nextSpeed = cap + (speed - cap) * decay;
        const scale = nextSpeed / speed;
        return {x: current.x * scale, z: current.z * scale};
    }
    return {x: current.x, z: current.z};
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
    preservedHorizontalVelocity,
    thrustDurationSeconds,
    thrustHeightGain,
    scoreForCompletion,
    createThrustState,
    updateThrust,
    regenerateThrust,
};
