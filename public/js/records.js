// Per-level/per-version records (Step 9), local storage only for now.

import {completionCriteria, completionMode} from './levels.js?v=20270101-1643';

function recordKey(levelNumber, levelVersion) {
    return `block.records.level${levelNumber}.v${levelVersion}`;
}

function createRecordStore(storage) {
    function load(levelNumber, levelVersion) {
        try {
            const raw = storage.getItem(recordKey(levelNumber, levelVersion));
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    function loadAnyVersion(levelNumber, currentVersion) {
        const current = load(levelNumber, currentVersion);
        if (current) {
            return {...current, oldBuild: false};
        }
        // Mark older-version records rather than mixing them with current.
        for (let version = currentVersion - 1; version >= 1; version--) {
            const old = load(levelNumber, version);
            if (old) {
                return {...old, oldBuild: true};
            }
        }
        return null;
    }

    function update(level, result) {
        if (!result || !result.counts) {
            return {record: load(level.number, level.version), newRecords: [], newRecordFields: []};
        }
        const previous = load(level.number, level.version) || {};
        const record = {...previous};
        const newRecords = [];
        const newRecordFields = [];
        function improve(field, value, better, label) {
            if (value === null || value === undefined) {
                return;
            }
            if (record[field] === undefined || better(value, record[field])) {
                record[field] = value;
                newRecords.push(label);
                newRecordFields.push(field);
            }
        }
        improve('highestFinalScore', result.finalScore,
            (a, b) => a > b, 'Highest score');
        if (result.mode === 'goal' && result.successful) {
            improve('fastestGoalTimeSeconds', result.completionTimeSeconds,
                (a, b) => a < b, 'Fastest time');
        }
        improve('bestBankedComboPoints', result.bestBankedComboPoints,
            (a, b) => a > b, 'Best combo');
        // Most combo actions is not recorded: multiplier starts at x1
        // and rises +1 per counting action, so it duplicates Highest
        // multiplier (Bill, 28 Dec 2026).
        improve('highestBankedMultiplier', result.highestBankedMultiplier,
            (a, b) => a > b, 'Highest multiplier');
        record.levelNumber = level.number;
        record.levelVersion = level.version;
        record.mode = level.mode;
        try {
            storage.setItem(
                recordKey(level.number, level.version),
                JSON.stringify(record)
            );
        } catch {
            // Storage may be unavailable; records are best-effort.
        }
        return {record, newRecords, newRecordFields};
    }

    function clearAll() {
        let removed = 0;
        try {
            const keys = [];
            for (let i = 0; i < storage.length; i++) {
                const key = storage.key(i);
                if (key && key.startsWith('block.records.')) keys.push(key);
            }
            keys.forEach((key) => { storage.removeItem(key); removed++; });
        } catch {
            // Storage may be unavailable.
        }
        return removed;
    }

    return {load, loadAnyVersion, update, clearAll};
}

// Normalise a catalogue definition for the existing game loop. The legacy
// scoring mode is derived from completion criteria (levels.js), never
// stored separately, and a null time limit (tutorials) stays null rather
// than being replaced with a default timer. Catalogue validity itself is
// checked by validateCatalogue() in levels.js and its tests.
function validateLevel(level) {
    const completion = completionCriteria(level);
    const mode = completionMode(level);
    const version = Number.isInteger(level && level.version) &&
        level.version > 0 ? level.version : 1;
    const timeLimitSeconds = level && level.timeLimitSeconds === null ? null :
        Number.isFinite(level && level.timeLimitSeconds) &&
        level.timeLimitSeconds > 0 ? level.timeLimitSeconds : 75;
    const fallPenaltyPercent = Number.isFinite(
        level && level.fallPenaltyPercent
    ) ? Math.max(0, level.fallPenaltyPercent) : 10;
    return {
        ...level, completion, mode, version, timeLimitSeconds,
        fallPenaltyPercent,
    };
}

export {createRecordStore, recordKey, validateLevel};
