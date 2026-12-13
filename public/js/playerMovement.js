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

function jumpHeight(jumpVelocity, gravity) {

    return (jumpVelocity * jumpVelocity) / (2 * Math.abs(gravity));

}

function timeToReachHeight(jumpVelocity, gravity, heightGain) {

    const g = Math.abs(gravity);
    const discriminant = (jumpVelocity * jumpVelocity) - (2 * g * heightGain);

    if (discriminant < 0) {
        return null;
    }

    // The later root is when the player comes back down to the target height.
    return (jumpVelocity + Math.sqrt(discriminant)) / g;

}

function scoreForCompletion(timeRemainingSeconds, falls) {

    return Math.max(0, Math.round(timeRemainingSeconds * 10) - (falls * 50));

}

export {
    horizontalVelocity,
    jumpHeight,
    timeToReachHeight,
    scoreForCompletion,
};
