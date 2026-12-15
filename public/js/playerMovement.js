// Small pure helpers, kept separate from Ammo.js so the basic movement
// arithmetic can be tested in Node without a browser.

function horizontalVelocity(moveDirection, speed) {

    const x = moveDirection.right - moveDirection.left;
    const z = moveDirection.back - moveDirection.forward;
    const length = Math.hypot(x, z);

    if (length === 0) {
        return {x: 0, z: 0};
    }

    return {
        x: (x / length) * speed,
        z: (z / length) * speed,
    };

}

function thrustDurationSeconds(thrust) {

    const usableThrust = Math.max(0, thrust.initial - thrust.cutOff);
    return thrust.usageRate > 0 ? usableThrust / thrust.usageRate : Infinity;

}

function thrustHeightGain(thrust) {

    // Approximate: the game holds the player at upwardVelocity while thrust
    // remains, ignoring the short time taken to reach that velocity.
    return thrust.upwardVelocity * thrustDurationSeconds(thrust);

}

function scoreForCompletion(timeRemainingSeconds, falls) {

    return Math.max(0, Math.round(timeRemainingSeconds * 10) - (falls * 50));

}

export {
    horizontalVelocity,
    thrustDurationSeconds,
    thrustHeightGain,
    scoreForCompletion,
};
