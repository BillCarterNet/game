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

function createCheckpointTracker(level, options = {}) {
    const basePoints = options.basePoints ?? 500;
    const heightPointsPerUnit = options.heightPointsPerUnit ?? 20;
    const speedPointsPerUnit = options.speedPointsPerUnit ?? 50;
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
            const hit = segmentIntersectsBox(from, to, checkpoint.box);
            if (!hit) {
                continue;
            }
            checkpoint.visited = true;
            respawnCheckpointId = checkpoint.id;
            const centreSeparation = Math.hypot(
                hit.point.x - checkpoint.centre.x,
                hit.point.y - checkpoint.centre.y,
                hit.point.z - checkpoint.centre.z
            );
            const overallSpeed = sample.overallSpeed ?? 0;
            const heightBonus = Math.round(
                centreSeparation * heightPointsPerUnit
            );
            const speedBonus = Math.round(
                overallSpeed * speedPointsPerUnit
            );
            results.push({
                type: 'checkpoint',
                checkpointId: checkpoint.id,
                kind: 'ordinary',
                crossingPoint: hit.point,
                centreSeparation,
                overallSpeed,
                basePoints: basePoints + heightBonus + speedBonus,
                checkpointBasePoints: basePoints,
                heightBonus,
                speedBonus,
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
            const hit = segmentIntersectsBox(from, to, final.box);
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
