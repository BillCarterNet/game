// Achievements: declarative definitions, pure evaluation, storage-injected.
// Achievements never gate levels. Live in-gameplay unlocking (e.g. landing
// a x5 combo) hooks into the same evaluator when the gameplay event feed
// is wired to it; definitions already describe those criteria.

const ACHIEVEMENTS_KEY = 'block.achievements.v1';

const achievementDefinitions = [
    {
        id: 'allTutorials',
        nameKey: 'achievements.allTutorials.name',
        descriptionKey: 'achievements.allTutorials.description',
        criteria: {kind: 'completeAllTutorials'},
    },
    {
        id: 'comboX5',
        nameKey: 'achievements.comboX5.name',
        descriptionKey: 'achievements.comboX5.description',
        criteria: {kind: 'highestMultiplierAtLeast', value: 5},
    },
];

function evaluateAchievement(definition, context) {
    const catalogue = context.catalogue || [];
    const completed = new Set(context.completedLevelIds || []);
    switch (definition.criteria.kind) {
        case 'completeAllTutorials': {
            const tutorials = catalogue.filter(
                (level) => level.category === 'tutorial');
            const done = tutorials.filter(
                (level) => completed.has(level.id)).length;
            return {
                unlocked: tutorials.length > 0 && done === tutorials.length,
                progress: {current: done, total: tutorials.length},
            };
        }
        case 'highestMultiplierAtLeast': {
            const current = Math.max(
                context.highestMultiplier || 0,
                context.result && context.result.highestBankedMultiplier || 0);
            return {
                unlocked: current >= definition.criteria.value,
                progress: {current, total: definition.criteria.value},
            };
        }
        default:
            return {unlocked: false, progress: null};
    }
}

function createAchievementStore(storage, definitions = achievementDefinitions) {
    let unlocked = {};
    try {
        const raw = storage && storage.getItem(ACHIEVEMENTS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        if (parsed && parsed.unlocked && typeof parsed.unlocked === 'object') {
            unlocked = {...parsed.unlocked};
        }
    } catch (error) {
        unlocked = {};
    }

    function save() {
        try {
            if (storage) {
                storage.setItem(ACHIEVEMENTS_KEY, JSON.stringify({unlocked}));
            }
        } catch (error) {
            // Never block play on achievement storage.
        }
    }

    return {
        definitions,
        isUnlocked: (id) => Boolean(unlocked[id]),
        list(context) {
            return definitions.map((definition) => {
                const evaluation = evaluateAchievement(definition, context);
                return {
                    ...definition,
                    unlocked: Boolean(unlocked[definition.id]) ||
                        evaluation.unlocked,
                    progress: evaluation.progress,
                };
            });
        },
        reset() {
            unlocked = {};
            save();
        },
        // Returns definitions newly unlocked by this evaluation.
        evaluate(context, now = new Date()) {
            const newlyUnlocked = [];
            for (const definition of definitions) {
                if (unlocked[definition.id]) continue;
                if (evaluateAchievement(definition, context).unlocked) {
                    unlocked[definition.id] = now.toISOString();
                    newlyUnlocked.push(definition);
                }
            }
            if (newlyUnlocked.length) save();
            return newlyUnlocked;
        },
    };
}

export {
    ACHIEVEMENTS_KEY,
    achievementDefinitions,
    createAchievementStore,
    evaluateAchievement,
};
