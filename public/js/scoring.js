// Banked/unbanked score and combo state (Step 3).
//
// This module is deliberately independent of rendering, Ammo.js and the DOM.
// Later steps feed it scoring events (rotations, face contacts, impacts,
// checkpoints and landings); Step 3 itself does not decide which gameplay
// events award points or change falling behaviour.
//
// Scoring event shape:
// {
//   type,                 // e.g. 'rotation', 'faceContact', 'checkpoint'
//   basePoints,           // unmultiplied points entering the combo
//   timeSeconds,          // level time when the event completed
//   blockId, face, checkpointId,
//   varietyKey,           // optional; defaults to type/block/face/checkpoint
//   countsForMultiplier,  // default true; false for passive/repeated events
//   extendsCombo          // default true
// }

const DEFAULT_SCORING_CONFIG = {
    comboWindowSeconds: 3,
    stableLandingSeconds: 0.3,
    fallPenaltyPercent: 10,
    fallPenaltyMinimum: 1000,
    // Variety is a proposal, not a settled value. The mechanism is present
    // but neutral by default: no distinct-type bonus and no repeat penalty
    // until playtesting chooses values.
    varietyBonusPerDistinctType: 0,
    repeatEventFactor: 1,
    maxRecentOutcomes: 50,
};

function finiteNumber(value, fallback) {
    return Number.isFinite(value) ? value : fallback;
}

function createScoringState(options = {}) {
    const config = {...DEFAULT_SCORING_CONFIG, ...options};
    config.comboWindowSeconds = Math.max(
        0,
        finiteNumber(config.comboWindowSeconds, 3)
    );
    config.stableLandingSeconds = Math.max(
        0,
        finiteNumber(config.stableLandingSeconds, 0.3)
    );
    config.fallPenaltyPercent = Math.max(
        0,
        finiteNumber(config.fallPenaltyPercent, 10)
    );
    config.fallPenaltyMinimum = Math.max(
        0,
        finiteNumber(config.fallPenaltyMinimum, 1000)
    );
    config.varietyBonusPerDistinctType = Math.max(
        0,
        finiteNumber(config.varietyBonusPerDistinctType, 0)
    );
    config.repeatEventFactor = Math.max(
        0,
        finiteNumber(config.repeatEventFactor, 1)
    );

    let bankedScore = 0;
    let combo = null;
    let finalResult = null;
    let bestBankedComboPoints = 0;
    let highestBankedMultiplier = 0;
    let highestBankedComboActions = 0;
    const recentOutcomes = [];
    const categoryStats = {};
    let fallPenaltyTotal = 0;
    let fallCount = 0;
    let lostComboPotentialTotal = 0;
    function categoryFor(type) {
        return {
            rotationSequence: 'rotations',
            faceContact: 'faceTouches',
            edgeLanding: 'edgeLandings',
            impact: 'impacts',
            checkpoint: 'checkpoints',
        }[type] || 'other';
    }
    function statsFor(category) {
        if (!categoryStats[category]) {
            categoryStats[category] = {count: 0, basePoints: 0, bankedPoints: 0};
        }
        return categoryStats[category];
    }

    function recordOutcome(outcome) {
        recentOutcomes.push(outcome);
        if (recentOutcomes.length > config.maxRecentOutcomes) {
            recentOutcomes.splice(
                0,
                recentOutcomes.length - config.maxRecentOutcomes
            );
        }
        return outcome;
    }

    function startCombo(timeSeconds) {
        combo = {
            basePoints: 0,
            actionCount: 0,
            multiplierActionCount: 0,
            multiplier: 1,
            startedAtSeconds: timeSeconds,
            lastEventAtSeconds: timeSeconds,
            expiresAtSeconds: timeSeconds + config.comboWindowSeconds,
            events: [],
            varietyCounts: new Map(),
            distinctVarietyKeys: new Set(),
        };
        return combo;
    }

    function clearCombo() {
        combo = null;
    }

    function bankCombo(reason = 'comboComplete', timeSeconds = null) {
        if (!combo) {
            return null;
        }
        const bankedPoints = combo.basePoints * combo.multiplier;
        const outcome = {
            type: 'comboBanked',
            reason,
            timeSeconds,
            basePoints: combo.basePoints,
            multiplier: combo.multiplier,
            bankedPoints,
            actionCount: combo.actionCount,
            distinctVarietyCount: combo.distinctVarietyKeys.size,
            bankedScoreBefore: bankedScore,
            bankedScoreAfter: bankedScore + bankedPoints,
        };
        for (const event of combo.events) {
            statsFor(categoryFor(event.type)).bankedPoints +=
                event.effectiveBasePoints * combo.multiplier;
        }
        bankedScore += bankedPoints;
        bestBankedComboPoints = Math.max(
            bestBankedComboPoints,
            bankedPoints
        );
        highestBankedMultiplier = Math.max(
            highestBankedMultiplier,
            combo.multiplier
        );
        highestBankedComboActions = Math.max(
            highestBankedComboActions,
            combo.actionCount
        );
        clearCombo();
        return recordOutcome(outcome);
    }

    function breakCombo(reason = 'comboBroken', timeSeconds = null) {
        if (!combo) {
            return null;
        }
        const outcome = {
            type: 'comboBroken',
            reason,
            timeSeconds,
            lostBasePoints: combo.basePoints,
            lostPotentialPoints: combo.basePoints * combo.multiplier,
            multiplier: combo.multiplier,
            actionCount: combo.actionCount,
            distinctVarietyCount: combo.distinctVarietyKeys.size,
            bankedScore,
        };
        lostComboPotentialTotal += outcome.lostPotentialPoints;
        clearCombo();
        return recordOutcome(outcome);
    }

    function update(timeSeconds, options = {}) {
        if (!combo || finalResult) {
            return null;
        }
        const stillSeconds = finiteNumber(options.stillSeconds, 0);
        const stableLanding = options.stableLanding === true ||
            (options.stillSeconds !== undefined &&
                stillSeconds >= config.stableLandingSeconds);
        if (stableLanding) {
            return bankCombo('stableLanding', timeSeconds);
        }
        if (timeSeconds >= combo.expiresAtSeconds) {
            return bankCombo('comboWindowExpired', timeSeconds);
        }
        return null;
    }

    function addEvent(event = {}) {
        if (finalResult) {
            return {accepted: false, reason: 'alreadyFinalised'};
        }
        const timeSeconds = finiteNumber(event.timeSeconds, 0);
        const basePoints = finiteNumber(event.basePoints, NaN);
        if (!event.type || !Number.isFinite(basePoints) || basePoints < 0) {
            return {accepted: false, reason: 'invalidScoringEvent'};
        }

        let bankedPreviousCombo = null;
        if (combo && timeSeconds >= combo.expiresAtSeconds) {
            bankedPreviousCombo = bankCombo(
                'comboWindowExpired',
                combo.expiresAtSeconds
            );
        }
        if (!combo) {
            startCombo(timeSeconds);
        }

        const varietyKey = event.varietyKey || [
            event.type,
            event.blockId || '',
            event.face || '',
            event.checkpointId || '',
        ].join(':');
        const previousVarietyCount = combo.varietyCounts.get(varietyKey) || 0;
        const isDistinctVariety = previousVarietyCount === 0;
        combo.varietyCounts.set(varietyKey, previousVarietyCount + 1);
        combo.distinctVarietyKeys.add(varietyKey);

        const repeatFactor = Math.pow(
            config.repeatEventFactor,
            previousVarietyCount
        );
        const varietyBonus = isDistinctVariety &&
            combo.distinctVarietyKeys.size > 1 ?
            config.varietyBonusPerDistinctType : 0;
        const effectiveBasePoints = (basePoints * repeatFactor) + varietyBonus;

        combo.actionCount++;
        if (event.countsForMultiplier !== false) {
            combo.multiplierActionCount++;
            combo.multiplier = Math.max(1, combo.multiplierActionCount);
        }
        combo.basePoints += effectiveBasePoints;
        combo.lastEventAtSeconds = timeSeconds;
        if (event.extendsCombo !== false) {
            combo.expiresAtSeconds = timeSeconds + config.comboWindowSeconds;
        }

        const storedEvent = {
            type: event.type,
            basePoints,
            effectiveBasePoints,
            varietyBonus,
            repeatFactor,
            timeSeconds,
            blockId: event.blockId || null,
            face: event.face || null,
            checkpointId: event.checkpointId || null,
            varietyKey,
            countsForMultiplier: event.countsForMultiplier !== false,
            extendsCombo: event.extendsCombo !== false,
        };
        combo.events.push(storedEvent);
        const stats = statsFor(categoryFor(event.type));
        stats.count += Number.isFinite(event.count) ? event.count : 1;
        stats.basePoints += effectiveBasePoints;

        return {
            accepted: true,
            event: storedEvent,
            bankedPreviousCombo,
            state: getState(timeSeconds),
        };
    }

    function applyFall(timeSeconds = null) {
        const brokenCombo = breakCombo('fall', timeSeconds);
        const percentagePenalty = bankedScore *
            (config.fallPenaltyPercent / 100);
        const penalty = Math.max(
            config.fallPenaltyMinimum,
            percentagePenalty
        );
        const bankedScoreBefore = bankedScore;
        bankedScore -= penalty;
        fallPenaltyTotal += penalty;
        fallCount++;
        return recordOutcome({
            type: 'fallPenalty',
            timeSeconds,
            penalty,
            percentagePenalty,
            bankedScoreBefore,
            bankedScoreAfter: bankedScore,
            brokenCombo,
        });
    }

    function finalise(options = {}) {
        if (finalResult) {
            return finalResult;
        }
        const mode = options.mode === 'trick' ? 'trick' : 'goal';
        const timeSeconds = finiteNumber(options.timeSeconds, null);
        const finalBreakdownPoints = Math.max(
            0,
            finiteNumber(options.finalBreakdownPoints, 0)
        );
        let bankedCombo = null;
        let brokenCombo = null;
        let successful = false;
        let counts = false;

        if (mode === 'trick') {
            // Trick levels finalise at timer expiry; an active combo is lost.
            brokenCombo = breakCombo('trickTimerExpired', timeSeconds);
            successful = true;
            counts = true;
        } else if (options.successful === true) {
            bankedCombo = bankCombo('goalComplete', timeSeconds);
            successful = true;
            counts = true;
        } else {
            brokenCombo = breakCombo(
                options.reason || 'goalUnsuccessful',
                timeSeconds
            );
        }

        const finalScore = counts ?
            bankedScore + finalBreakdownPoints : null;
        finalResult = {
            mode,
            successful,
            counts,
            timeSeconds,
            bankedScore,
            finalBreakdownPoints: counts ? finalBreakdownPoints : 0,
            finalScore,
            bankedCombo,
            brokenCombo,
            categoryStats: JSON.parse(JSON.stringify(categoryStats)),
            fallPenaltyTotal,
            fallCount,
            lostComboPotentialTotal,
            bestBankedComboPoints,
            highestBankedMultiplier,
            highestBankedComboActions,
        };
        return recordOutcome({type: 'finalised', ...finalResult});
    }

    function reset() {
        bankedScore = 0;
        combo = null;
        finalResult = null;
        bestBankedComboPoints = 0;
        highestBankedMultiplier = 0;
        highestBankedComboActions = 0;
        recentOutcomes.length = 0;
        for (const key of Object.keys(categoryStats)) delete categoryStats[key];
        fallPenaltyTotal = 0;
        fallCount = 0;
        lostComboPotentialTotal = 0;
    }

    function getState(timeSeconds = null) {
        return {
            bankedScore,
            unbankedBasePoints: combo ? combo.basePoints : 0,
            unbankedPotentialPoints: combo ?
                combo.basePoints * combo.multiplier : 0,
            multiplier: combo ? combo.multiplier : 1,
            comboActionCount: combo ? combo.actionCount : 0,
            comboActive: Boolean(combo),
            comboStartedAtSeconds: combo ? combo.startedAtSeconds : null,
            comboLastEventAtSeconds: combo ?
                combo.lastEventAtSeconds : null,
            comboExpiresAtSeconds: combo ? combo.expiresAtSeconds : null,
            comboTimeRemainingSeconds: combo &&
                Number.isFinite(timeSeconds) ?
                Math.max(0, combo.expiresAtSeconds - timeSeconds) : null,
            distinctVarietyCount: combo ?
                combo.distinctVarietyKeys.size : 0,
            categoryStats: JSON.parse(JSON.stringify(categoryStats)),
            fallPenaltyTotal,
            fallCount,
            lostComboPotentialTotal,
            bestBankedComboPoints,
            highestBankedMultiplier,
            highestBankedComboActions,
            finalResult,
            config: {...config},
        };
    }

    return {
        updateConfig: (values) => Object.assign(config, values),
        extendCombo: (timeSeconds) => {
            if (!combo || finalResult) return false;
            combo.lastEventAtSeconds = timeSeconds;
            combo.expiresAtSeconds = timeSeconds + config.comboWindowSeconds;
            return true;
        },
        addEvent,
        update,
        bankCombo,
        breakCombo,
        applyFall,
        finalise,
        reset,
        getState,
        getRecentOutcomes: () => [...recentOutcomes],
        getComboEvents: () => combo ? [...combo.events] : [],
    };
}

export {DEFAULT_SCORING_CONFIG, createScoringState};
