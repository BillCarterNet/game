// Progression/unlocks: pure, storage-injected, unit-testable.
// Rules: every tutorial is mandatory core (Bill, 30 Dec 2026,
// plan D1/D2) and tutorials unlock in order — only T1 is open at
// the start (Bill, 1 Jan 2027); E1 unlocks only once all tutorials
// are complete;
// M1 after all Easy complete, H1 after all Medium complete; within
// a difficulty levels unlock sequentially and stay replayable.
// Existing players are grandfathered (D3, Bill, 31 Dec 2026): saved
// progress is left alone, so anyone who already completed E1 keeps
// access via the completed check below.
// Completion is recorded only for counted runs meeting all criteria —
// that decision is made by the finalisation caller, never here.

const PROGRESSION_KEY = 'block.progression.v1';

function sequenceOf(level) {
    const match = level && typeof level.id === 'string' ?
        level.id.match(/^[TEMH]([1-9]\d*)$/) : null;
    return match ? Number(match[1]) : null;
}

function bySequence(levelsInCategory) {
    return [...levelsInCategory].sort(
        (a, b) => (sequenceOf(a) || 0) - (sequenceOf(b) || 0));
}

function isUnlocked(level, catalogue, completedLevelIds) {
    if (!level) return false;
    const completed = new Set(completedLevelIds || []);
    if (completed.has(level.id)) return true;

    const sameCategory = bySequence(
        catalogue.filter((item) => item.category === level.category));
    const index = sameCategory.findIndex((item) => item.id === level.id);
    if (index < 0) return false;
    if (index > 0) {
        return completed.has(sameCategory[index - 1].id);
    }
    // First level of a category. T1 is always open; E1 is gated on
    // all tutorials.
    if (level.category === 'tutorial') return true;
    if (level.category === 'easy') {
        const tutorials = catalogue.filter(
            (item) => item.category === 'tutorial');
        return tutorials.every((item) => completed.has(item.id));
    }
    const prerequisiteCategory = level.category === 'medium' ? 'easy' :
        level.category === 'hard' ? 'medium' : null;
    if (!prerequisiteCategory) return false;
    const prerequisites = catalogue.filter(
        (item) => item.category === prerequisiteCategory);
    return prerequisites.length > 0 &&
        prerequisites.every((item) => completed.has(item.id));
}

function unlockRequirement(level, catalogue) {
    if (!level) return null;
    const sameCategory = bySequence(
        catalogue.filter((item) => item.category === level.category));
    const index = sameCategory.findIndex((item) => item.id === level.id);
    if (index > 0) return {kind: 'completeLevel', levelId: sameCategory[index - 1].id};
    if (level.category === 'easy') return {kind: 'completeAll', category: 'tutorial'};
    if (level.category === 'medium') return {kind: 'completeAll', category: 'easy'};
    if (level.category === 'hard') return {kind: 'completeAll', category: 'medium'};
    return null;
}

// "Next" follows catalogue order across categories (Bill, 30 Dec
// 2026, plan Step 1/D5): last tutorial -> E1, last Easy -> M1 when it
// exists. The catalogue is authored in play order, so this is simply
// the following entry; whether it is unlocked is the caller's check.
function nextLevelId(level, catalogue) {
    if (!level) return null;
    const index = catalogue.findIndex((item) => item.id === level.id);
    return index >= 0 && index + 1 < catalogue.length ?
        catalogue[index + 1].id : null;
}

function tutorialsComplete(catalogue, completedLevelIds) {
    const completed = new Set(completedLevelIds || []);
    const tutorials = catalogue.filter(
        (level) => level.category === 'tutorial');
    return tutorials.length > 0 &&
        tutorials.every((level) => completed.has(level.id));
}

function normaliseState(value, catalogue) {
    const ids = new Set(catalogue.map((level) => level.id));
    const completedLevelIds = Array.isArray(value && value.completedLevelIds) ?
        [...new Set(value.completedLevelIds.filter((id) => ids.has(id)))] : [];
    const allUnlocked = Boolean(value && value.allUnlocked);
    let selectedLevelId = ids.has(value && value.selectedLevelId) ?
        value.selectedLevelId : null;
    const selected = catalogue.find((level) => level.id === selectedLevelId);
    if (!selected || !(allUnlocked ||
            isUnlocked(selected, catalogue, completedLevelIds))) {
        // New player (or a saved selection the tutorial gate now
        // locks): start on the first incomplete tutorial.
        const firstTutorial = bySequence(catalogue.filter(
            (level) => level.category === 'tutorial'))
            .find((level) => !completedLevelIds.includes(level.id));
        const firstUnlocked = catalogue.find((level) =>
            allUnlocked || isUnlocked(level, catalogue, completedLevelIds));
        selectedLevelId = (firstTutorial || firstUnlocked ||
            catalogue[0] || {}).id || null;
    }
    // High-score latch (plan Step 2 Pass 2): once all tutorials are
    // complete, tutorial high scores unlock for good — adding a new
    // tutorial later does not re-lock it. Grandfathered for players
    // who already completed all tutorials, or E1, before the latch
    // existed.
    const firstEasy = bySequence(catalogue.filter(
        (level) => level.category === 'easy'))[0];
    const highScoresUnlocked = Boolean(value && value.highScoresUnlocked) ||
        tutorialsComplete(catalogue, completedLevelIds) ||
        Boolean(firstEasy && completedLevelIds.includes(firstEasy.id));
    return {completedLevelIds, selectedLevelId, allUnlocked,
        highScoresUnlocked};
}

function createProgressionStore(storage, catalogue) {
    let state = normaliseState(null, catalogue);
    try {
        const raw = storage && storage.getItem(PROGRESSION_KEY);
        if (raw) state = normaliseState(JSON.parse(raw), catalogue);
    } catch (error) {
        state = normaliseState(null, catalogue);
    }

    function save() {
        try {
            if (storage) storage.setItem(PROGRESSION_KEY, JSON.stringify(state));
        } catch (error) {
            // Storage may be unavailable/full; progression still works
            // for this session and must never block startup or play.
        }
        return state;
    }

    return {
        getState: () => ({
            completedLevelIds: [...state.completedLevelIds],
            selectedLevelId: state.selectedLevelId,
            allUnlocked: state.allUnlocked,
            highScoresUnlocked: state.highScoresUnlocked,
        }),
        isHighScoresUnlocked: () => state.highScoresUnlocked,
        isCompleted: (levelId) => state.completedLevelIds.includes(levelId),
        isUnlocked: (level) => state.allUnlocked ||
            isUnlocked(level, catalogue, state.completedLevelIds),
        // Returns {newlyCompleted, highScoresJustUnlocked}.
        completeLevel(levelId) {
            const result = {newlyCompleted: false,
                highScoresJustUnlocked: false};
            if (!catalogue.some((level) => level.id === levelId)) {
                return result;
            }
            if (!state.completedLevelIds.includes(levelId)) {
                state.completedLevelIds.push(levelId);
                result.newlyCompleted = true;
            }
            if (!state.highScoresUnlocked &&
                    tutorialsComplete(catalogue, state.completedLevelIds)) {
                state.highScoresUnlocked = true;
                result.highScoresJustUnlocked = true;
            }
            if (result.newlyCompleted || result.highScoresJustUnlocked) {
                save();
            }
            return result;
        },
        selectLevel(levelId) {
            const level = catalogue.find((item) => item.id === levelId);
            if (!level || !(state.allUnlocked ||
                isUnlocked(level, catalogue, state.completedLevelIds))) {
                return false;
            }
            state.selectedLevelId = levelId;
            save();
            return true;
        },
        // Testing helpers (Options > Testing, debug Tuning tab).
        // Unlock-all is an override flag, not fake completions, so
        // completion status and records stay truthful.
        unlockAll() {
            state.allUnlocked = true;
            state.highScoresUnlocked = true;
            save();
            return true;
        },
        resetProgress() {
            state = normaliseState(null, catalogue);
            save();
            return state.selectedLevelId;
        },
        // Seed completion from existing per-level records so players who
        // completed First Steps before progression existed keep their
        // unlocks. Record keys are read, never rewritten.
        seedFromRecords(recordForLevel) {
            let changed = false;
            for (const level of catalogue) {
                const record = recordForLevel(level);
                if (record && Number.isFinite(record.highestFinalScore) &&
                    !state.completedLevelIds.includes(level.id)) {
                    state.completedLevelIds.push(level.id);
                    changed = true;
                }
            }
            if (!state.highScoresUnlocked &&
                    tutorialsComplete(catalogue, state.completedLevelIds)) {
                state.highScoresUnlocked = true;
                changed = true;
            }
            if (changed) save();
            return changed;
        },
    };
}

export {
    PROGRESSION_KEY,
    createProgressionStore,
    isUnlocked,
    nextLevelId,
    sequenceOf,
    tutorialsComplete,
    unlockRequirement,
};
