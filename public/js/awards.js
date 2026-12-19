// Face, impact and stable-landing awards (Step 7).

const FACE_BITS = {
    top: 1,
    bottom: 2,
    'side+x': 4,
    'side-x': 8,
    'side+z': 16,
    'side-z': 32,
};
const ALL_FACES_MASK = 63;

function faceCategory(face) {
    if (face === 'top' || face === 'bottom') {
        return face;
    }
    return face && face.startsWith('side') ? 'side' : null;
}

function createAwardTracker(options = {}) {
    const facePoints = {
        top: options.facePoints?.top ?? 100,
        side: options.facePoints?.side ?? 250,
        bottom: options.facePoints?.bottom ?? 1000,
    };
    const allSixFacesBonus = options.allSixFacesBonus ?? 1000;
    const impactMinImpulse = options.impactMinImpulse ?? 750;
    const impactPointsPerImpulse = options.impactPointsPerImpulse ?? 0.5;
    const stableLandingSeconds = options.stableLandingSeconds ?? 0.3;
    const stableMaxLinearSpeed = options.stableMaxLinearSpeed ?? 0.5;
    const stableMaxAngularSpeed = options.stableMaxAngularSpeed ?? 0.5;
    const edgeLandingPoints = options.edgeLandingPoints ?? 2500;
    const edgeLandingSeconds = options.edgeLandingSeconds ?? 0.15;
    const edgeMinUpDot = options.edgeMinUpDot ?? 0.35;
    const edgeMaxUpDot = options.edgeMaxUpDot ?? 0.9;
    const edgeMaxLinearSpeed = options.edgeMaxLinearSpeed ?? 1.5;
    const edgeMaxAngularSpeed = options.edgeMaxAngularSpeed ?? 1.5;

    const faceMasks = new Map();
    const completedBlocks = new Set();
    let facesTouched = 0;
    let stableSinceSeconds = null;
    let stableReported = false;
    let edgeSinceSeconds = null;
    let edgeReported = false;

    function reset() {
        faceMasks.clear();
        completedBlocks.clear();
        facesTouched = 0;
        stableSinceSeconds = null;
        stableReported = false;
        edgeSinceSeconds = null;
        edgeReported = false;
    }

    function recordFaceContact(event = {}) {
        if (event.blockType !== 'normal' || !event.clear) {
            return null;
        }
        const bit = FACE_BITS[event.face];
        const category = faceCategory(event.face);
        if (!bit || !category || !event.blockId) {
            return null;
        }
        const previousMask = faceMasks.get(event.blockId) || 0;
        if (previousMask & bit) {
            return null;
        }
        const mask = previousMask | bit;
        faceMasks.set(event.blockId, mask);
        facesTouched++;
        const completedAllSix = mask === ALL_FACES_MASK &&
            !completedBlocks.has(event.blockId);
        if (completedAllSix) {
            completedBlocks.add(event.blockId);
        }
        return {
            type: 'faceContact',
            blockId: event.blockId,
            face: event.face,
            category,
            basePoints: facePoints[category],
            mask,
            facesOnBlock: Object.values(FACE_BITS)
                .filter((value) => mask & value).length,
            completedAllSix,
        };
    }

    function impactAward(event = {}) {
        const impulse = event.maxImpulse || 0;
        if (impulse < impactMinImpulse) {
            return null;
        }
        return {
            type: 'impact',
            blockId: event.blockId || null,
            face: event.face || null,
            impulse,
            basePoints: Math.round(
                (impulse - impactMinImpulse) * impactPointsPerImpulse
            ),
        };
    }

    function observeStability(state = {}) {
        const stable = state.hasContact &&
            (state.linearSpeed ?? Infinity) <= stableMaxLinearSpeed &&
            (state.angularSpeed ?? Infinity) <= stableMaxAngularSpeed;
        if (!stable) {
            stableSinceSeconds = null;
            stableReported = false;
            return false;
        }
        if (stableSinceSeconds === null) {
            stableSinceSeconds = state.timeSeconds ?? 0;
        }
        if (!stableReported &&
            (state.timeSeconds ?? 0) - stableSinceSeconds >=
                stableLandingSeconds) {
            stableReported = true;
            return true;
        }
        return false;
    }

    function observeEdgeLanding(state = {}) {
        const upDot = Math.abs(state.upDot ?? 1);
        const onEdge = state.hasContact &&
            upDot >= edgeMinUpDot &&
            upDot <= edgeMaxUpDot &&
            (state.linearSpeed ?? Infinity) <= edgeMaxLinearSpeed &&
            (state.angularSpeed ?? Infinity) <= edgeMaxAngularSpeed;
        if (!onEdge) {
            edgeSinceSeconds = null;
            edgeReported = false;
            return null;
        }
        if (edgeSinceSeconds === null) {
            edgeSinceSeconds = state.timeSeconds ?? 0;
        }
        if (!edgeReported &&
            (state.timeSeconds ?? 0) - edgeSinceSeconds >=
                edgeLandingSeconds - 1e-9) {
            edgeReported = true;
            return {
                type: 'edgeLanding',
                basePoints: edgeLandingPoints,
                upDot,
            };
        }
        return null;
    }

    function getState() {
        return {
            facesTouched,
            completedBlocks: [...completedBlocks],
            allSixBlocks: completedBlocks.size,
            allSixFacesBonusTotal: completedBlocks.size * allSixFacesBonus,
            faceMasks: Object.fromEntries(faceMasks),
            stableReported,
        };
    }

    return {
        recordFaceContact,
        impactAward,
        observeStability,
        observeEdgeLanding,
        reset,
        getState,
    };
}

export {createAwardTracker, FACE_BITS, ALL_FACES_MASK};
