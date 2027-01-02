// Generalised checkpoints (Step 8): explicit trigger volumes, segment
// crossing, any-order all-required ordinary checkpoints, once-only scoring,
// most-recent respawn, and early-final termination.

function segmentIntersectsBox(from, to, box) {
    let tMin = 0;
    let tMax = 1;
    for (const axis of ['x', 'y', 'z']) {
        const delta = to[axis] - from[axis];
        if (Math.abs(delta) < 1e-9) {
            if (from[axis] < box.min[axis] || from[axis] > box.max[axis]) {
                return null;
            }
            continue;
        }
        let t1 = (box.min[axis] - from[axis]) / delta;
        let t2 = (box.max[axis] - from[axis]) / delta;
        if (t1 > t2) {
            [t1, t2] = [t2, t1];
        }
        tMin = Math.max(tMin, t1);
        tMax = Math.min(tMax, t2);
        if (tMin > tMax) {
            return null;
        }
    }
    return {
        t: tMin,
        point: {
            x: from.x + (to.x - from.x) * tMin,
            y: from.y + (to.y - from.y) * tMin,
            z: from.z + (to.z - from.z) * tMin,
        },
    };
}

function triggerBox(block, options) {
    const height = options.triggerHeight ?? 5;
    const thickness = options.tileThickness ?? 2;
    return {
        min: {
            x: block.x - block.width / 2,
            y: block.top - thickness,
            z: block.z - block.depth / 2,
        },
        max: {
            x: block.x + block.width / 2,
            y: block.top + height,
            z: block.z + block.depth / 2,
        },
    };
}

function rotateVector(vector, q) {
    if (!q) return vector;
    const uv = {
        x: q.y * vector.z - q.z * vector.y,
        y: q.z * vector.x - q.x * vector.z,
        z: q.x * vector.y - q.y * vector.x,
    };
    const uuv = {
        x: q.y * uv.z - q.z * uv.y,
        y: q.z * uv.x - q.x * uv.z,
        z: q.x * uv.y - q.y * uv.x,
    };
    return {
        x: vector.x + 2 * (q.w * uv.x + uuv.x),
        y: vector.y + 2 * (q.w * uv.y + uuv.y),
        z: vector.z + 2 * (q.w * uv.z + uuv.z),
    };
}

function playerSegmentHit(from, to, box, sample) {
    const half = sample.playerHalfExtents;
    if (!half) return segmentIntersectsBox(from, to, box);
    let best = null;
    for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
        if (!sx && !sy && !sz) continue;
        const offset = rotateVector(
            {x: sx * half.x, y: sy * half.y, z: sz * half.z},
            sample.playerQuaternion
        );
        const hit = segmentIntersectsBox(
            {x: from.x + offset.x, y: from.y + offset.y, z: from.z + offset.z},
            {x: to.x + offset.x, y: to.y + offset.y, z: to.z + offset.z},
            box
        );
        if (hit && (!best || hit.t < best.t)) best = hit;
    }
    const centreHit = segmentIntersectsBox(from, to, box);
    if (centreHit && (!best || centreHit.t < best.t)) best = centreHit;
    return best;
}

// Goal completion (Bill, 29 Dec 2026): the whole slab inside the
// goal block's four edges, landed on its top, and stationary
// (linear and angular). Flying or sliding through the old trigger
// volume no longer completes the level; neither does hovering
// stationary above it (contact required when the sample says).
// How far off straight the slab is, in degrees (Bill, 29 Dec
// 2026): deviation from the nearest axis-aligned orientation,
// whichever face is down — flat upside-down or square on a side
// both read 0, a 45-degree yaw or a tilt reads that many degrees.
// The 24 axis-aligned orientations are the cube rotation group;
// generate their quaternions from signed axis permutations with
// determinant +1 and take the smallest rotation angle to any.
const AXIS_ALIGNED_QUATERNIONS = (() => {
    const permutations = [
        [0, 1, 2], [0, 2, 1], [1, 0, 2],
        [1, 2, 0], [2, 0, 1], [2, 1, 0],
    ];
    const quaternions = [];
    for (const perm of permutations) {
        const parity = (perm[0] - perm[1]) * (perm[0] - perm[2]) *
            (perm[1] - perm[2]) < 0 ? 1 : -1;
        for (const sx of [-1, 1]) for (const sy of [-1, 1])
                for (const sz of [-1, 1]) {
            if (parity * sx * sy * sz !== 1) continue;
            // Rotation matrix columns: local axes mapped to signed
            // world axes. Convert to a quaternion.
            const signs = [sx, sy, sz];
            const m = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
            for (let column = 0; column < 3; column++) {
                m[perm[column]][column] = signs[column];
            }
            const trace = m[0][0] + m[1][1] + m[2][2];
            let q;
            if (trace > 0) {
                const scale = Math.sqrt(trace + 1) * 2;
                q = {
                    w: scale / 4,
                    x: (m[2][1] - m[1][2]) / scale,
                    y: (m[0][2] - m[2][0]) / scale,
                    z: (m[1][0] - m[0][1]) / scale,
                };
            } else if (m[0][0] > m[1][1] && m[0][0] > m[2][2]) {
                const scale = Math.sqrt(1 + m[0][0] - m[1][1] - m[2][2]) * 2;
                q = {
                    w: (m[2][1] - m[1][2]) / scale,
                    x: scale / 4,
                    y: (m[0][1] + m[1][0]) / scale,
                    z: (m[0][2] + m[2][0]) / scale,
                };
            } else if (m[1][1] > m[2][2]) {
                const scale = Math.sqrt(1 + m[1][1] - m[0][0] - m[2][2]) * 2;
                q = {
                    w: (m[0][2] - m[2][0]) / scale,
                    x: (m[0][1] + m[1][0]) / scale,
                    y: scale / 4,
                    z: (m[1][2] + m[2][1]) / scale,
                };
            } else {
                const scale = Math.sqrt(1 + m[2][2] - m[0][0] - m[1][1]) * 2;
                q = {
                    w: (m[1][0] - m[0][1]) / scale,
                    x: (m[0][2] + m[2][0]) / scale,
                    y: (m[1][2] + m[2][1]) / scale,
                    z: scale / 4,
                };
            }
            quaternions.push(q);
        }
    }
    return quaternions;
})();

function rotationDeviationDegrees(quaternion) {
    if (!quaternion) return 0;
    let best = 0;
    for (const candidate of AXIS_ALIGNED_QUATERNIONS) {
        const dot = Math.abs(
            quaternion.x * candidate.x + quaternion.y * candidate.y +
            quaternion.z * candidate.z + quaternion.w * candidate.w
        );
        best = Math.max(best, Math.min(1, dot));
    }
    return 2 * Math.acos(best) * 180 / Math.PI;
}

function playerSettledOnFinal(position, final, sample, options) {
    const block = final.block;
    if ((sample.overallSpeed ?? 0) > (options.finalMaxSpeed ?? 0.5)) {
        return false;
    }
    if ((sample.angularSpeed ?? 0) >
            (options.finalMaxAngularSpeed ?? 0.5)) {
        return false;
    }
    if (sample.hasContact === false) {
        return false;
    }
    const half = sample.playerHalfExtents || {x: 0, y: 0, z: 0};
    const minX = block.x - block.width / 2;
    const maxX = block.x + block.width / 2;
    const minZ = block.z - block.depth / 2;
    const maxZ = block.z + block.depth / 2;
    let bottom = Infinity;
    for (const sx of [-1, 1]) for (const sy of [-1, 1])
            for (const sz of [-1, 1]) {
        const offset = rotateVector(
            {x: sx * half.x, y: sy * half.y, z: sz * half.z},
            sample.playerQuaternion
        );
        const cornerX = position.x + offset.x;
        const cornerZ = position.z + offset.z;
        if (cornerX < minX - 1e-6 || cornerX > maxX + 1e-6 ||
                cornerZ < minZ - 1e-6 || cornerZ > maxZ + 1e-6) {
            return false;
        }
        bottom = Math.min(bottom, position.y + offset.y);
    }
    const tolerance = options.finalLandingTolerance ?? 0.3;
    return position.y > block.top &&
        bottom >= block.top - tolerance &&
        bottom <= block.top + tolerance;
}

function createCheckpointTracker(level, options = {}) {
    const heightPointsPerUnit = options.heightPointsPerUnit ?? 100;
    const speedPointsPerUnit = options.speedPointsPerUnit ?? 50;
    const spinPointsPerRadPerSec = options.spinPointsPerRadPerSec ?? 150;
    const thickness = options.tileThickness ?? 2;
    const ordinary = level.blocks
        .filter((block) => block.type === 'checkpoint')
        .map((block) => ({
            id: block.id,
            kind: 'ordinary',
            block,
            centre: {x: block.x, y: block.top - thickness / 2, z: block.z},
            box: triggerBox(block, options),
            visited: false,
        }));
    const finalBlock = level.blocks.find((block) => block.type === 'finish');
    const final = finalBlock ? {
        id: finalBlock.id,
        kind: 'final',
        block: finalBlock,
        centre: {
            x: finalBlock.x,
            y: finalBlock.top - thickness / 2,
            z: finalBlock.z,
        },
        box: triggerBox(finalBlock, options),
        visited: false,
    } : null;
    let respawnCheckpointId = null;
    let terminatedEarly = false;

    function reset() {
        ordinary.forEach((checkpoint) => {
            checkpoint.visited = false;
        });
        if (final) {
            final.visited = false;
        }
        respawnCheckpointId = null;
        terminatedEarly = false;
    }

    function missing() {
        return ordinary.filter((checkpoint) => !checkpoint.visited);
    }

    function observeSegment(from, to, sample = {}) {
        const results = [];
        for (const checkpoint of ordinary) {
            if (checkpoint.visited) {
                continue;
            }
            const hit = playerSegmentHit(from, to, checkpoint.box, sample);
            if (!hit) {
                continue;
            }
            checkpoint.visited = true;
            respawnCheckpointId = checkpoint.id;
            // Height is vertical only (Bill, 2 Jan 2027): how
            // high the player's centre is above the checkpoint
            // block's top surface at the crossing, not the 3D
            // distance from its centre — horizontal offset earns
            // nothing.
            const centreY = from.y + (to.y - from.y) * hit.t;
            const height = Math.max(0,
                centreY - checkpoint.block.top);
            const overallSpeed = sample.overallSpeed ?? 0;
            const heightBonus = Math.round(
                height * heightPointsPerUnit
            );
            const speedBonus = Math.round(
                overallSpeed * speedPointsPerUnit
            );
            const spinBonus = Math.round(
                (sample.angularSpeed ?? 0) * spinPointsPerRadPerSec
            );
            results.push({
                type: 'checkpoint',
                checkpointId: checkpoint.id,
                kind: 'ordinary',
                crossingPoint: hit.point,
                height,
                overallSpeed,
                basePoints: heightBonus + speedBonus + spinBonus,
                heightBonus,
                speedBonus,
                spinBonus,
                respawnPosition: {
                    x: checkpoint.block.x,
                    y: checkpoint.block.top + 2,
                    z: checkpoint.block.z,
                },
                visitedCount: ordinary.length - missing().length,
                requiredCount: ordinary.length,
            });
        }
        if (final && !final.visited && !terminatedEarly) {
            const settled = playerSettledOnFinal(to, final, sample, options);
            const hit = settled ? {t: 1, point: {...to}} : null;
            if (hit) {
                const missingCheckpoints = missing();
                if (missingCheckpoints.length > 0) {
                    terminatedEarly = true;
                    results.push({
                        type: 'earlyFinal',
                        checkpointId: final.id,
                        kind: 'final',
                        crossingPoint: hit.point,
                        missingCheckpointIds:
                            missingCheckpoints.map((item) => item.id),
                        visitedCount:
                            ordinary.length - missingCheckpoints.length,
                        requiredCount: ordinary.length,
                    });
                } else {
                    final.visited = true;
                    results.push({
                        type: 'finalCheckpoint',
                        checkpointId: final.id,
                        kind: 'final',
                        crossingPoint: hit.point,
                        centreSeparation: Math.hypot(
                            hit.point.x - final.centre.x,
                            hit.point.y - final.centre.y,
                            hit.point.z - final.centre.z
                        ),
                        overallSpeed: sample.overallSpeed ?? 0,
                        centreDistance: Math.hypot(
                            hit.point.x - final.block.x,
                            hit.point.z - final.block.z
                        ),
                        rotationDegrees: rotationDeviationDegrees(
                            sample.playerQuaternion
                        ),
                        visitedCount: ordinary.length,
                        requiredCount: ordinary.length,
                    });
                }
            }
        }
        return results;
    }

    function getState() {
        return {
            visitedIds: ordinary
                .filter((checkpoint) => checkpoint.visited)
                .map((checkpoint) => checkpoint.id),
            missingIds: missing().map((checkpoint) => checkpoint.id),
            visitedCount: ordinary.length - missing().length,
            requiredCount: ordinary.length,
            respawnCheckpointId,
            finalVisited: Boolean(final && final.visited),
            terminatedEarly,
        };
    }

    return {observeSegment, reset, getState};
}

export {createCheckpointTracker, segmentIntersectsBox};
