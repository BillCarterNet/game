// Gameplay event foundation (Step 2).
//
// This module deliberately does not award points, remove health or change
// level state. It turns normalised contact observations into stable events
// that later scoring, sound and debug systems can consume.
//
// Contact observations are plain objects supplied by the physics adapter:
// {
//   blockId, blockType,
//   points: [{normalLocal, localPoint, worldPoint, impulse, distance}],
//   maxImpulse, totalImpulse,
//   preStepLinearVelocity, preStepAngularVelocity, preStepSpeed,
//   closingSpeed
// }

const FACE_BY_AXIS = {
    x: {positive: 'side+x', negative: 'side-x', category: 'side'},
    y: {positive: 'top', negative: 'bottom', category: null},
    z: {positive: 'side+z', negative: 'side-z', category: 'side'},
};

function vectorLength(vector) {

    return Math.hypot(vector.x || 0, vector.y || 0, vector.z || 0);

}

function normaliseVector(vector) {

    const length = vectorLength(vector);
    if (!length) {
        return {x: 0, y: 0, z: 0};
    }
    return {
        x: (vector.x || 0) / length,
        y: (vector.y || 0) / length,
        z: (vector.z || 0) / length,
    };

}

function classifyFace(normalLocal, options = {}) {

    const clearDominance = options.clearDominance ?? 0.8;
    const normal = normaliseVector(normalLocal || {});
    const axes = ['x', 'y', 'z']
        .map((axis) => ({axis, value: normal[axis], magnitude: Math.abs(normal[axis])}))
        .sort((a, b) => b.magnitude - a.magnitude);
    const dominant = axes[0];
    const second = axes[1];

    if (!dominant || dominant.magnitude === 0) {
        return {
            face: 'ambiguous',
            category: 'ambiguous',
            confidence: 0,
            clear: false,
            normalLocal: normal,
        };
    }

    const definition = FACE_BY_AXIS[dominant.axis];
    const face = dominant.value >= 0 ? definition.positive : definition.negative;
    const category = definition.category || face;
    const confidence = dominant.magnitude;
    const margin = dominant.magnitude - second.magnitude;

    return {
        face,
        category,
        confidence,
        margin,
        clear: confidence >= clearDominance,
        normalLocal: normal,
    };

}

function aggregateFace(points, options = {}) {

    const weightedNormal = {x: 0, y: 0, z: 0};
    let totalWeight = 0;
    const classifications = [];

    for (const point of points || []) {
        const classification = classifyFace(point.normalLocal, options);
        classifications.push(classification);
        // Impulse is useful evidence, but resting contacts can have tiny or
        // zero impulse. Give every point a small base weight so geometry is
        // not lost, then let stronger points dominate.
        const weight = 1 + Math.max(0, point.impulse || 0);
        weightedNormal.x += classification.normalLocal.x * weight;
        weightedNormal.y += classification.normalLocal.y * weight;
        weightedNormal.z += classification.normalLocal.z * weight;
        totalWeight += weight;
    }

    const aggregate = classifyFace(weightedNormal, options);
    const clearFaces = [...new Set(
        classifications.filter((item) => item.clear).map((item) => item.face)
    )];

    return {
        ...aggregate,
        clearFaces,
        pointClassifications: classifications,
        totalWeight,
    };

}

function createGameplayEventTracker(options = {}) {

    const maxRecentEvents = options.maxRecentEvents ?? 50;
    const impactMinImpulse = options.impactMinImpulse ?? 250;
    const clearDominance = options.clearDominance ?? 0.8;
    const listeners = new Set();
    const activeContacts = new Map();
    const recentEvents = [];
    let sequence = 0;
    let hadAnyContact = false;

    function emit(type, data = {}, context = {}) {

        const event = {
            sequence: ++sequence,
            type,
            timeSeconds: context.timeSeconds ?? null,
            frame: context.frame ?? null,
            ...data,
        };
        recentEvents.push(event);
        if (recentEvents.length > maxRecentEvents) {
            recentEvents.splice(0, recentEvents.length - maxRecentEvents);
        }
        for (const listener of listeners) {
            listener(event);
        }
        return event;

    }

    function observeContacts(contacts, context = {}) {

        const emitted = [];
        const seenBlockIds = new Set();
        const wasAirborne = !hadAnyContact;

        for (const contact of contacts || []) {
            if (!contact || !contact.blockId) {
                continue;
            }
            seenBlockIds.add(contact.blockId);
            const face = aggregateFace(contact.points, {clearDominance});
            const previous = activeContacts.get(contact.blockId);
            const isNewContact = !previous;
            const previousFaces = previous ? previous.faces : new Set();
            const currentFaces = new Set(previousFaces);
            if (face.clear) {
                currentFaces.add(face.face);
            }
            for (const clearFace of face.clearFaces) {
                currentFaces.add(clearFace);
            }

            const contactState = {
                blockId: contact.blockId,
                blockType: contact.blockType || null,
                faces: currentFaces,
                face: face.face,
                category: face.category,
                confidence: face.confidence,
                clear: face.clear,
                pointCount: (contact.points || []).length,
                maxImpulse: contact.maxImpulse || 0,
                totalImpulse: contact.totalImpulse || 0,
                startedAtSeconds: previous ?
                    previous.startedAtSeconds : (context.timeSeconds ?? null),
                lastSeenAtSeconds: context.timeSeconds ?? null,
            };
            activeContacts.set(contact.blockId, contactState);

            const baseData = {
                blockId: contact.blockId,
                blockType: contact.blockType || null,
                face: face.face,
                category: face.category,
                confidence: face.confidence,
                clear: face.clear,
                pointCount: contactState.pointCount,
                maxImpulse: contactState.maxImpulse,
                totalImpulse: contactState.totalImpulse,
                preStepLinearVelocity: contact.preStepLinearVelocity || null,
                preStepAngularVelocity: contact.preStepAngularVelocity || null,
                preStepSpeed: contact.preStepSpeed ?? null,
                closingSpeed: contact.closingSpeed ?? null,
            };

            if (isNewContact) {
                emitted.push(emit('blockFaceContact', baseData, context));
                if (face.face === 'top' && face.clear) {
                    emitted.push(emit('topSurfaceContact', baseData, context));
                    if (wasAirborne) {
                        emitted.push(emit('landed', baseData, context));
                    }
                }
                if ((contact.maxImpulse || 0) >= impactMinImpulse) {
                    emitted.push(emit('impact', {
                        ...baseData,
                        impactMinImpulse,
                    }, context));
                }
            } else {
                // Rolling or sliding can reveal a new clear face without the
                // pair separating. Emit that as a new face contact, but do
                // not repeat the same face every physics frame.
                for (const clearFace of currentFaces) {
                    if (!previousFaces.has(clearFace)) {
                        const data = {
                            ...baseData,
                            face: clearFace,
                            category: clearFace === 'top' || clearFace === 'bottom' ?
                                clearFace : 'side',
                            clear: true,
                        };
                        emitted.push(emit('blockFaceContact', data, context));
                        if (clearFace === 'top') {
                            emitted.push(emit('topSurfaceContact', data, context));
                        }
                    }
                }
                if (
                    (contact.maxImpulse || 0) >= impactMinImpulse &&
                    !previous.impactReported
                ) {
                    contactState.impactReported = true;
                    emitted.push(emit('impact', {
                        ...baseData,
                        impactMinImpulse,
                    }, context));
                } else if (previous.impactReported) {
                    contactState.impactReported = true;
                }
            }

            if (isNewContact && (contact.maxImpulse || 0) >= impactMinImpulse) {
                contactState.impactReported = true;
            }
        }

        for (const [blockId, previous] of [...activeContacts.entries()]) {
            if (!seenBlockIds.has(blockId)) {
                activeContacts.delete(blockId);
                emitted.push(emit('blockSeparated', {
                    blockId,
                    blockType: previous.blockType,
                    faces: [...previous.faces],
                    startedAtSeconds: previous.startedAtSeconds,
                    lastSeenAtSeconds: previous.lastSeenAtSeconds,
                }, context));
            }
        }

        hadAnyContact = activeContacts.size > 0;
        return emitted;

    }

    function reset(reason = 'reset', context = {}) {

        activeContacts.clear();
        hadAnyContact = false;
        return emit('gameplayEventsReset', {reason}, context);

    }

    return {
        emit,
        observeContacts,
        reset,
        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },
        getRecentEvents() {
            return [...recentEvents];
        },
        getActiveContacts() {
            return [...activeContacts.values()].map((contact) => ({
                ...contact,
                faces: [...contact.faces],
            }));
        },
        isAirborne() {
            return activeContacts.size === 0;
        },
    };

}

export {aggregateFace, classifyFace, createGameplayEventTracker};
