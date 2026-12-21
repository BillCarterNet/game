// Rotation trick tracking (Step 6).
//
// Counts completed 360-degree rotations regardless of axis by integrating
// delta-quaternion rotation while airborne. Reversing rotation subtracts
// from the accumulated angle, so rocking back and forth cannot farm
// completed rotations. Completed rotations stay pending until a qualifying
// top-surface contact, ordinary checkpoint or successful finish converts
// them into one combo action; falling discards them.

const HALF_ROTATION_RADIANS = Math.PI;

function normaliseQuaternion(quaternion) {
    const q = quaternion || {};
    const length = Math.hypot(q.x || 0, q.y || 0, q.z || 0, q.w ?? 1);
    if (!length) {
        return {x: 0, y: 0, z: 0, w: 1};
    }
    return {
        x: (q.x || 0) / length,
        y: (q.y || 0) / length,
        z: (q.z || 0) / length,
        w: (q.w ?? 1) / length,
    };
}

function multiplyQuaternions(a, b) {
    return {
        x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
        y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
        z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
        w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    };
}

function inverseQuaternion(q) {
    return {x: -q.x, y: -q.y, z: -q.z, w: q.w};
}

function rotationPoints(count, basePoints, incrementPerExtraRotation) {
    if (count <= 0) {
        return 0;
    }
    // Each additional spin in the sequence adds an increasing amount:
    // 1 spin = base, 2 = base + (base+increment), etc.
    if (count < 1) {
        return count * basePoints;
    }
    return count * basePoints +
        incrementPerExtraRotation * count * (count - 1) / 2;
}

function createRotationTracker(options = {}) {
    const basePoints = options.basePoints ?? 100;
    const incrementPerExtraRotation =
        options.incrementPerExtraRotation ?? 50;

    let previousQuaternion = null;
    let referenceAxis = null;
    let accumulatedRadians = 0;
    let pendingHalfRotations = 0;
    let maxHalfRotationsReached = 0;
    let newHalfRotations = 0;
    let airborne = false;
    let totalCompletedRotations = 0;

    function reset() {
        previousQuaternion = null;
        referenceAxis = null;
        accumulatedRadians = 0;
        pendingHalfRotations = 0;
        maxHalfRotationsReached = 0;
        newHalfRotations = 0;
        airborne = false;
    }

    function discard() {
        const discarded = pendingHalfRotations / 2;
        accumulatedRadians = 0;
        pendingHalfRotations = 0;
        maxHalfRotationsReached = 0;
        referenceAxis = null;
        return discarded;
    }

    function observe(quaternion, isAirborne) {
        newHalfRotations = 0;
        const current = normaliseQuaternion(quaternion);
        airborne = Boolean(isAirborne);

        if (!previousQuaternion) {
            previousQuaternion = current;
            return getState();
        }

        if (!airborne) {
            // Contact ends the current airborne period: partial rotation is
            // lost, completed pending rotations remain until they qualify
            // or are discarded by falling/reset.
            accumulatedRadians = pendingHalfRotations * HALF_ROTATION_RADIANS;
            referenceAxis = null;
            previousQuaternion = current;
            return getState();
        }

        let delta = multiplyQuaternions(
            current,
            inverseQuaternion(previousQuaternion)
        );
        previousQuaternion = current;
        if (delta.w < 0) {
            delta = {x: -delta.x, y: -delta.y, z: -delta.z, w: -delta.w};
        }
        const w = Math.min(1, Math.max(-1, delta.w));
        const angle = 2 * Math.acos(w);
        if (angle < 1e-6) {
            return getState();
        }
        const sinHalf = Math.sin(angle / 2);
        const axis = sinHalf > 1e-6 ? {
            x: delta.x / sinHalf,
            y: delta.y / sinHalf,
            z: delta.z / sinHalf,
        } : {x: 1, y: 0, z: 0};

        if (!referenceAxis) {
            referenceAxis = axis;
            accumulatedRadians += angle;
        } else {
            const dot = axis.x * referenceAxis.x +
                axis.y * referenceAxis.y +
                axis.z * referenceAxis.z;
            if (dot < 0) {
                accumulatedRadians = Math.max(
                    0,
                    accumulatedRadians - angle
                );
            } else {
                accumulatedRadians += angle;
                referenceAxis = axis;
            }
        }

        pendingHalfRotations = Math.floor(
            (accumulatedRadians + 1e-9) / HALF_ROTATION_RADIANS
        );
        if (pendingHalfRotations > maxHalfRotationsReached) {
            newHalfRotations =
                pendingHalfRotations - maxHalfRotationsReached;
            maxHalfRotationsReached = pendingHalfRotations;
            totalCompletedRotations += newHalfRotations / 2;
        }
        return getState();
    }

    function consume(reason = 'landed') {
        if (pendingHalfRotations <= 0) {
            accumulatedRadians = 0;
            referenceAxis = null;
            return null;
        }
        const count = pendingHalfRotations / 2;
        const result = {
            type: 'rotationSequence',
            reason,
            count,
            basePoints: Math.round(rotationPoints(
                count,
                basePoints,
                incrementPerExtraRotation
            )),
        };
        pendingHalfRotations = 0;
        maxHalfRotationsReached = 0;
        accumulatedRadians = 0;
        referenceAxis = null;
        return result;
    }

    function getState() {
        return {
            airborne,
            pendingRotations: pendingHalfRotations / 2,
            pendingHalfRotations,
            newHalfRotations,
            accumulatedDegrees: accumulatedRadians * 180 / Math.PI,
            pendingBasePoints: Math.round(rotationPoints(
                pendingHalfRotations / 2,
                basePoints,
                incrementPerExtraRotation
            )),
            totalCompletedRotations,
        };
    }

    return {observe, consume, discard, reset, getState};
}

export {createRotationTracker, rotationPoints};
