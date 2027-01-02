// Level definitions are deliberately plain data. Block `id` values are stable
// within the level for contact/gameplay events. A block's `top` is the
// height of its upper surface at its centre, which makes designing steps
// easier than working with the centre of each box. Optional rotationX and
// rotationZ values are in degrees; start, checkpoint and finish stay flat.
//
// The catalogue is the single source of truth for level identity and
// completion criteria. Completion is compositional: every declared
// criterion must be met before a run counts for unlocking the next level
// or registering a high score. There is no separate level-type field;
// labels and the legacy scoring mode are derived from the criteria.

const levelCategories = [
    {id: 'tutorial', label: 'Tutorials', prefix: 'T'},
    {id: 'easy', label: 'Easy', prefix: 'E'},
    {id: 'medium', label: 'Medium', prefix: 'M'},
    {id: 'hard', label: 'Hard', prefix: 'H'},
];

const categoryById = new Map(levelCategories.map((category) => [
    category.id, category,
]));
const categoryByPrefix = new Map(levelCategories.map((category) => [
    category.prefix, category,
]));

// Tutorials (Bill, 28 Dec 2026): start and goal only, no timer, no fall
// penalty. Across first (core move-and-thrust traversal), then up
// (thrust rhythm and meter management). Sized by simulation: across is
// a 27-unit edge-to-edge gap, about seven thrust taps with the meter
// nearly spent; up is a goal 10 high, which tap-when-falling nearly
// reaches and slightly earlier taps do. The up goal is offset forward
// because the finish trigger needs the whole slab inside its volume —
// a goal directly overhead could only be bonked from underneath.
const tutorialTwo = {
    id: 'T2',
    number: 5,
    name: 'Thrusting Across',
    category: 'tutorial',
    difficulty: 'tutorial',
    version: 1,
    descriptionKey: 'levels.T2.description',
    objectiveKey: 'levels.T2.objective',
    introKey: 'levels.T2.intro',
    // Staged intro screens (Bill, 29 Dec 2026): controls (one
    // movement sentence, one thrust sentence), thrust tap versus
    // hold, the thrust meter (split onto its own screen — the
    // combined thrust screen was too much information), then the
    // objective. The game stays frozen until every screen is
    // cleared. Controls/thrust wording is device-specific so no
    // string mixes desktop and mobile references.
    introScreens: [
        {
            headingKey: 'levels.T2.introThrustHeading',
            mobileBodyKey: 'levels.T2.introThrustMobile',
            desktopBodyKey: 'levels.T2.introThrustDesktop',
        },
        {
            headingKey: 'levels.T2.introThrustMeterHeading',
            bodyKey: 'levels.T2.introThrustMeter',
        },
        {
            headingKey: 'levels.T2.introObjectiveHeading',
            bodyKey: 'levels.T2.introObjective',
        },
    ],
    environment: 'arid',
    environmentFormat: 'png',
    timeLimitSeconds: null,
    challengeTimeLimitSeconds: 40,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: ['checkpointCrossed'],
    },
    fallPenaltyPercent: 0,
    fallPenaltyMinimum: 0,
    // No spawn drop on tutorials: the impact/combo is confusing
    // before combos are taught (Bill, 29 Dec 2026). Per-level
    // setting — a combo tutorial can declare spawnDrop true or
    // {heightOffset, downwardVelocity} instead.
    spawnDrop: false,
    // HUD elements switch on gradually through the tutorials
    // (Bill, 30 Dec 2026): T1/T2 teach movement and thrust, so only
    // the thrust meter shows; combo/rotations/notifications/time/
    // score arrive with the lessons that explain them.
    hudElements: {
        thrust: true, combo: false, rotations: false,
        notifications: false, time: false, score: false,
    },
    spawn: {x: 0, y: 0.5, z: 3},
    blocks: [
        {id: 'start', x: 0, z: 3, width: 9, depth: 9, top: 0, type: 'start'},
        // Goal moved back the same distance again (Bill, 29 Dec
        // 2026: "way too close"): edge-to-edge gap doubled from 21
        // to 42 units.
        {id: 'finish', x: 0, z: -48, width: 9, depth: 9, top: 0, type: 'finish'},
    ],
};

const tutorialThree = {
    id: 'T3',
    number: 6,
    name: 'Thrusting Up',
    category: 'tutorial',
    difficulty: 'tutorial',
    version: 1,
    descriptionKey: 'levels.T3.description',
    objectiveKey: 'levels.T3.objective',
    introKey: 'levels.T3.intro',
    // One intro screen, heading is the lesson name alone (no "T2 —"
    // prefix) and no controls line (Bill, 29 Dec 2026).
    introScreens: [
        {
            headingKey: 'levels.T3.introHeading',
            bodyKey: 'levels.T3.intro',
        },
    ],
    environment: 'space',
    environmentFormat: 'png',
    timeLimitSeconds: null,
    challengeTimeLimitSeconds: 30,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: ['checkpointCrossed'],
    },
    fallPenaltyPercent: 0,
    fallPenaltyMinimum: 0,
    // No spawn drop on tutorials: the impact/combo is confusing
    // before combos are taught (Bill, 29 Dec 2026). Per-level
    // setting — a combo tutorial can declare spawnDrop true or
    // {heightOffset, downwardVelocity} instead.
    spawnDrop: false,
    hudElements: {
        thrust: true, combo: false, rotations: false,
        notifications: false, time: false, score: false,
    },
    spawn: {x: 0, y: 0.5, z: 3},
    blocks: [
        {id: 'start', x: 0, z: 3, width: 9, depth: 9, top: 0, type: 'start'},
        // Raised 50% again (Bill, 29 Dec 2026): top 10 -> 15.
        {id: 'finish', x: 0, z: -13, width: 9, depth: 9, top: 15, type: 'finish'},
    ],
};

// Goal placement (plan Step 5, Bill 1 Jan 2027): start and goal
// very close so the lesson is placement, not travel — whole block
// inside the goal edges, landed and stationary, centre/alignment
// bonuses. Inserted before T5 in catalogue order.
const tutorialOne = {
    id: 'T1',
    number: 8,
    name: 'Goal Placement',
    category: 'tutorial',
    difficulty: 'tutorial',
    version: 2,
    descriptionKey: 'levels.T1.description',
    objectiveKey: 'levels.T1.objective',
    introKey: 'levels.T1.intro',
    introScreens: [
        {
            headingKey: 'levels.T2.introControlsHeading',
            mobileBodyKey: 'levels.T1.introControlsMobile',
            desktopBodyKey: 'levels.T1.introControlsDesktop',
        },
        {
            headingKey: 'levels.T1.introHeading',
            bodyKey: 'levels.T1.intro',
        },
        {
            headingKey: 'levels.T1.introBonusHeading',
            bodyKey: 'levels.T1.introBonus',
        },
    ],
    environment: 'space',
    environmentFormat: 'png',
    timeLimitSeconds: null,
    challengeTimeLimitSeconds: 20,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: ['goalPlaced'],
    },
    fallPenaltyPercent: 0,
    fallPenaltyMinimum: 0,
    spawnDrop: false,
    // Movement and placement only (Bill, 2 Jan 2027): no thrust UI,
    // and no score or trick notifications — skills are not taught
    // yet. Placement bonuses arrive on the completion message.
    hudElements: {
        thrust: false, combo: false, rotations: false,
        notifications: false, time: false, score: false,
    },
    spawn: {x: 0, y: 0.5, z: 6},
    blocks: [
        {id: 'start', x: 0, z: 6, width: 9, depth: 9, top: 0, type: 'start'},
        // Narrow bridge (Bill, 2 Jan 2027): twice as long and half
        // as wide as start/goal, 2-unit gaps either side, so the
        // placement lesson has a journey with some care needed.
        {id: 'bridge', x: -2.25, xFar: 4.5, z: -8, width: 4.5, widthFar: 2.25, depth: 18, top: 0, type: 'normal'},
        {id: 'finish', x: 0, z: -23.5, width: 9, depth: 9, top: 0, type: 'finish'},
    ],
};

// First Trick (Bill, 1 Jan 2027): T5 in the final order (T3 goal
// placement and T4 checkpoints still to come, inserted before it).
// Start high, fall off to the right onto the goal below — goal to
// the right because straight ahead only the top of its detection
// area is visible. The hard landing scores an Impact trick;
// only the Impact notification shows here, combos not mentioned yet.
// Checkpoints (Bill, 2 Jan 2027): three checkpoints, spin then
// speed then height, joined by diagonal tapered bridges like T1.
// A tumble ramp before the first (works well, Bill's playtest), a
// steep straight slippery 24-degree downhill chute aimed at the
// second checkpoint for speed (normal friction made it sticky,
// Bill's playtest; ride it hands-off, overspeed preservation lets
// the slope build speed past the movement cap), then a launch
// ramp swung 90 degrees to run right, side-on to the camera for
// a better view of the flight (Bill, 2 Jan 2027), up and over
// the third checkpoint, which sits low beyond the lip so a good
// pass flies high above it — height is vertical height above
// the checkpoint, so the old climb-to-a-high-block layout earned
// almost none. Bridge and goal continue right at that low level.
// Checkpoints restore thrust.
const tutorialFour = {
    id: 'T4',
    number: 9,
    name: 'Checkpoints',
    category: 'tutorial',
    difficulty: 'tutorial',
    version: 2,
    descriptionKey: 'levels.T4.description',
    objectiveKey: 'levels.T4.objective',
    introKey: 'levels.T4.intro',
    introScreens: [
        {
            headingKey: 'levels.T4.introHeading',
            bodyKey: 'levels.T4.intro',
        },
        {
            headingKey: 'levels.T4.introScoringHeading',
            bodyKey: 'levels.T4.introScoring',
        },
    ],
    environment: 'arid',
    environmentFormat: 'png',
    timeLimitSeconds: null,
    challengeTimeLimitSeconds: 60,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: ['checkpointCrossed'],
    },
    fallPenaltyPercent: 0,
    fallPenaltyMinimum: 0,
    spawnDrop: false,
    // Only checkpoint skills show (Bill, 2 Jan 2027): checkpoint
    // notifications (plus the checkpoints-missing warning), no
    // score, combo, rotations or other trick notifications.
    hudElements: {
        thrust: true, combo: false, rotations: false,
        notifications: true, time: false, score: false,
    },
    visibleNotifications: ['checkpoint', 'checkpointsMissing'],
    spawn: {x: 0, y: 0.5, z: 6},
    blocks: [
        {id: 'start', x: 0, z: 6, width: 9, depth: 9, top: 0, type: 'start'},
        {id: 'bridge-1', x: -2.25, xFar: 4.5, z: -6, width: 4.5, widthFar: 3, depth: 14, top: 0, type: 'normal'},
        {id: 'tumble-ramp', x: 4, z: -16, width: 6, depth: 8, top: 1, rotationX: -30, type: 'normal'},
        {id: 'checkpoint-spin', x: 7, z: -26, width: 9, depth: 9, top: 0, type: 'checkpoint'},
        {id: 'bridge-2', x: 7, z: -40, width: 7, depth: 18, top: -3.66, rotationX: 24, type: 'slippery'},
        {id: 'checkpoint-speed', x: 7, z: -54, width: 9, depth: 9, top: -9, type: 'checkpoint'},
        {id: 'launch-ramp', x: 18.6, z: -54, width: 16, depth: 6, top: -5.24, rotationZ: 28, type: 'normal'},
        {id: 'checkpoint-height', x: 34, z: -54, width: 9, depth: 9, top: -7, type: 'checkpoint'},
        {id: 'bridge-3', x: 43.5, z: -54, width: 10, depth: 4.5, top: -7, type: 'normal'},
        {id: 'finish', x: 53, z: -54, width: 9, depth: 9, top: -7, type: 'finish'},
    ],
};

const tutorialFive = {
    id: 'T5',
    number: 7,
    name: 'First Trick',
    category: 'tutorial',
    difficulty: 'tutorial',
    version: 1,
    descriptionKey: 'levels.T5.description',
    objectiveKey: 'levels.T5.objective',
    introKey: 'levels.T5.intro',
    introScreens: [
        {
            headingKey: 'levels.T5.introHeading',
            bodyKey: 'levels.T5.intro',
        },
        {
            headingKey: 'levels.T5.introImpactHeading',
            bodyKey: 'levels.T5.introImpact',
        },
    ],
    environment: 'wood',
    environmentFormat: 'jpg',
    timeLimitSeconds: null,
    challengeTimeLimitSeconds: 20,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: ['impact'],
    },
    fallPenaltyPercent: 0,
    fallPenaltyMinimum: 0,
    spawnDrop: false,
    // Only the Impact shows (Bill, 2 Jan 2027): impact
    // notifications, no score, combo, rotations or other trick
    // notifications.
    hudElements: {
        thrust: true, combo: false, rotations: false,
        notifications: true, time: false, score: false,
    },
    visibleNotifications: ['impact'],
    spawn: {x: 0, y: 15.5, z: 3},
    blocks: [
        {id: 'start', x: 0, z: 3, width: 9, depth: 9, top: 15, type: 'start'},
        {id: 'finish', x: 10, z: 3, width: 9, depth: 9, top: 4, type: 'finish'},
    ],
};

const levelOne = {
    id: 'E1',
    // Records identity is the legacy number, kept with each level when
    // ids shift: new E1 takes number 3, old E1 (now E2) keeps 1 and
    // old E2 (now E3) keeps 2, so existing records stay with their level.
    number: 3,
    name: 'First Steps',
    category: 'easy',
    difficulty: 'easy',
    version: 1,
    faceTouches: 'all',
    descriptionKey: 'levels.E1.description',
    objectiveKey: 'levels.E1.objective',
    introKey: 'levels.E1.intro',
    environment: 'space',
    environmentFormat: 'png',
    timeLimitSeconds: 45,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: [],
    },
    fallPenaltyPercent: 10,
    spawn: {x: 0, y: 2, z: 3},
    // Deliberately minimal (Bill, 28 Dec 2026): start, three flat
    // normal blocks, finish. No checkpoint, no rotation.
    blocks: [
        {id: 'start', x: 0,  z: 3,   width: 9, depth: 9, top: 0, type: 'start'},
        {id: 'normal-1', x: 0,  z: -11, width: 7, depth: 7, top: 0, type: 'normal'},
        {id: 'normal-2', x: 4,  z: -21, width: 6, depth: 6, top: 1, type: 'normal'},
        {id: 'normal-3', x: -2, z: -31, width: 6, depth: 6, top: 2, type: 'normal'},
        {id: 'finish', x: 0,  z: -42, width: 9, depth: 9, top: 2, type: 'finish'},
    ],
};

const levelTwo = {
    id: 'E2',
    // Legacy numeric identity: existing records are stored under
    // block.records.level1.v2 and must not be orphaned by the E1 id.
    number: 1,
    name: 'Steeper Steps',
    category: 'easy',
    difficulty: 'easy',
    // Version 4: spaced ~12% wider, all-normal blocks, angles to 45
    // degrees (28 Dec 2026); earlier records load as old-version.
    version: 4,
    faceTouches: 'all',
    descriptionKey: 'levels.E2.description',
    objectiveKey: 'levels.E2.objective',
    introKey: 'levels.E2.intro',
    environment: 'arid',
    environmentFormat: 'png',
    timeLimitSeconds: 84,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: [],
    },
    fallPenaltyPercent: 10,
    spawn: {x: 0, y: 2, z: 3},
    blocks: [
        {id: 'start', x: 0,   z: 3,   width: 9, depth: 9, top: 0, type: 'start'},
        // Positions spaced ~12% wider than the original layout; every
        // non-special block is normal type (ids kept stable).
        {id: 'normal-1', x: 0,    z: -12.7,  width: 7, depth: 7, top: 0, type: 'normal', rotationX: -18},
        {id: 'step-1', x: 5.6,  z: -22.8,  width: 6, depth: 6, top: 1, type: 'normal', rotationZ: -25},
        {id: 'step-2', x: 11.2, z: -31.7,  width: 6, depth: 6, top: 2, type: 'normal', rotationX: 20},
        {id: 'narrow-1', x: 5.6,  z: -41.8,  width: 5, depth: 5, top: 2, type: 'normal', rotationX: 35},
        {id: 'checkpoint-1', x: -2.2, z: -50.8,  width: 6, depth: 6, top: 3, type: 'checkpoint'},
        {id: 'slippery-1', x: -9,   z: -59.7,  width: 5, depth: 5, top: 3, type: 'normal', rotationZ: 45},
        {id: 'step-3', x: -3.4, z: -69.8,  width: 6, depth: 6, top: 4, type: 'normal', rotationX: -30},
        {id: 'narrow-2', x: 4.5,  z: -78.8,  width: 5, depth: 5, top: 4, type: 'normal', rotationZ: -45},
        {id: 'bouncy-1', x: 10.1, z: -87.7,  width: 6, depth: 6, top: 5, type: 'normal', rotationX: 30},
        {id: 'normal-2', x: 4.5,  z: -97.8,  width: 6, depth: 6, top: 5, type: 'normal', rotationZ: 18},
        {id: 'finish', x: 0,    z: -111.2, width: 9, depth: 9, top: 6, type: 'finish'},
    ],
};

const levelThree = {
    id: 'E3',
    number: 2,
    name: 'Sideways',
    category: 'easy',
    difficulty: 'easy',
    // Version 2 (Step 2a, Bill 1 Jan 2027): slippery/bouncy/step/
    // narrow cleaned out — all normal blocks, wild orientations
    // including a full 90-degree wall. Old records mark old version.
    version: 2,
    descriptionKey: 'levels.E3.description',
    objectiveKey: 'levels.E3.objective',
    introKey: 'levels.E3.intro',
    environment: 'wood',
    environmentFormat: 'jpg',
    timeLimitSeconds: 90,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: [],
    },
    fallPenaltyPercent: 10,
    spawn: {x: 0, y: 2, z: 3},
    blocks: [
        {id: 'start', x: 0,   z: 3,    width: 9, depth: 9, top: 0, type: 'start'},
        {id: 'normal-1', x: -6,  z: -10,  width: 7, depth: 7, top: 0, type: 'normal', rotationZ: 25},
        {id: 'normal-2', x: -12, z: -19,  width: 6, depth: 6, top: 1, type: 'normal', rotationX: -40},
        {id: 'normal-3', x: -6,  z: -28,  width: 5, depth: 5, top: 2, type: 'normal', rotationZ: -55},
        {id: 'checkpoint-1', x: 2,   z: -37,  width: 6, depth: 6, top: 2, type: 'checkpoint'},
        {id: 'normal-4', x: 9,   z: -46,  width: 5, depth: 5, top: 3, type: 'normal', rotationX: 65},
        // Full 90 degrees: a wall across the route to thrust over.
        // Centre y = top - 1, so the wall spans y -2..4, top edge 4.
        {id: 'normal-5', x: 3,   z: -55,  width: 6, depth: 6, top: 2, type: 'normal', rotationZ: 90},
        {id: 'normal-6', x: -4,  z: -64,  width: 6, depth: 6, top: 4, type: 'normal', rotationX: -70},
        {id: 'normal-7', x: -11, z: -73,  width: 5, depth: 5, top: 5, type: 'normal', rotationZ: 45},
        {id: 'checkpoint-2', x: -4,  z: -82,  width: 6, depth: 6, top: 5, type: 'checkpoint'},
        {id: 'normal-8', x: 4,   z: -91,  width: 6, depth: 6, top: 6, type: 'normal', rotationX: 35},
        {id: 'normal-9', x: 10,  z: -100, width: 6, depth: 6, top: 7, type: 'normal', rotationZ: -80},
        {id: 'finish', x: 4,   z: -111, width: 9, depth: 9, top: 7, type: 'finish'},
    ],
};

const levelFour = {
    id: 'E4',
    number: 4,
    name: 'Acid Trip',
    category: 'easy',
    difficulty: 'easy',
    // Version 2: spinner axis changed from vertical (y) to horizontal
    // across the level (x), so v1 records show as old-version.
    version: 2,
    faceTouches: 'all',
    descriptionKey: 'levels.E4.description',
    objectiveKey: 'levels.E4.objective',
    introKey: 'levels.E4.intro',
    environment: 'acid',
    // Faces stored base64 (.jpg.b64) and decoded by the loaders:
    // the GitHub connector route here cannot push binary files.
    environmentFormat: 'b64',
    timeLimitSeconds: 75,
    completion: {
        requiresGoal: true,
        minimumScore: null,
        minimumCombo: null,
        requiredEvents: [],
    },
    fallPenaltyPercent: 10,
    spawn: {x: 0, y: 2, z: 3},
    // Moving blocks (Bill, 28 Dec 2026): orange blocks slide laterally
    // or spin. The spinner turns on a horizontal axis across the level
    // (x), top moving towards the finish. Motion is a function of the
    // level clock.
    blocks: [
        {id: 'start', x: 0,   z: 3,   width: 9, depth: 9, top: 0, type: 'start'},
        {id: 'normal-1', x: 0,   z: -11, width: 7, depth: 7, top: 0, type: 'normal'},
        {id: 'moving-1', x: 0,   z: -22, width: 6, depth: 6, top: 1, type: 'moving',
            motion: {axis: 'x', amplitude: 4, periodSeconds: 6}},
        {id: 'checkpoint-1', x: 0,   z: -34, width: 6, depth: 6, top: 2, type: 'checkpoint'},
        {id: 'spinning-1', x: 0,   z: -46, width: 8, depth: 8, top: 2, type: 'moving',
            motion: {spin: 'x', periodSeconds: 10}},
        {id: 'moving-2', x: -4,  z: -58, width: 6, depth: 6, top: 3, type: 'moving',
            motion: {axis: 'x', amplitude: 5, periodSeconds: 5, phase: 1.6}},
        {id: 'normal-2', x: 4,   z: -69, width: 6, depth: 6, top: 4, type: 'normal', rotationZ: 15},
        {id: 'finish', x: 0,   z: -81, width: 9, depth: 9, top: 4, type: 'finish'},
    ],
};

const catalogue = [
    tutorialOne, tutorialTwo, tutorialThree, tutorialFour, tutorialFive,
    levelOne, levelTwo, levelThree, levelFour,
];

function isFiniteNumber(value) {
    return typeof value === 'number' && Number.isFinite(value);
}

function completionCriteria(level) {
    const completion = level && level.completion;
    if (!completion || typeof completion !== 'object') {
        // Legacy definitions used mode instead of criteria.
        return {
            requiresGoal: !(level && level.mode === 'trick'),
            minimumScore: null,
            minimumCombo: null,
            requiredEvents: [],
        };
    }
    return {
        requiresGoal: completion.requiresGoal === true,
        minimumScore: isFiniteNumber(completion.minimumScore) ?
            completion.minimumScore : null,
        minimumCombo: isFiniteNumber(completion.minimumCombo) ?
            completion.minimumCombo : null,
        requiredEvents: Array.isArray(completion.requiredEvents) ?
            [...completion.requiredEvents] : [],
    };
}

// Legacy scoring finalisation still switches on goal/trick. Derive it in
// this one place so it can never disagree with the declared criteria.
function completionMode(level) {
    return completionCriteria(level).requiresGoal ? 'goal' : 'trick';
}

function derivedLevelLabel(level) {
    if (level && level.category === 'tutorial') return 'tutorial';
    return completionCriteria(level).requiresGoal ? 'goal' : 'trick';
}

// Intro screens shown before a level starts, with the game frozen
// until they are all cleared (Bill, 29 Dec 2026). A level may declare
// staged introScreens (headingKey plus bodyKey, or mobile/desktop body
// keys); otherwise its handwritten introKey text is the single screen,
// with the device controls line underneath. Returns string keys only;
// code.js translates them.
function introScreensForLevel(level, coarsePointer) {
    if (Array.isArray(level.introScreens) && level.introScreens.length) {
        return level.introScreens.map((screen) => ({
            headingKey: screen.headingKey,
            bodyKey: coarsePointer ?
                (screen.mobileBodyKey || screen.bodyKey) :
                (screen.desktopBodyKey || screen.bodyKey),
            includeControls: false,
        }));
    }
    return [{
        headingKey: null,
        bodyKey: level.introKey,
        includeControls: true,
    }];
}

// Spawn drop (Bill, 28-29 Dec 2026): by default the player spawns
// above the start block so the landing is an Impact that starts a
// combo. That is confusing on the tutorial levels, so a level may
// declare spawnDrop: false and set spawn at resting height on the
// start block (T1/T2 spawn y 0.5 = start top 0 + slab half-height,
// so there is no drop at all, including fall respawns), or an object
// overriding heightOffset/downwardVelocity — e.g. a future combo
// tutorial can keep or tune the drop. Defaults come from
// gameConfig.player.spawn (debug-tunable).
function spawnDropForLevel(level, defaults) {
    if (level.spawnDrop === false) {
        return {heightOffset: 0, downwardVelocity: 0};
    }
    if (level.spawnDrop && typeof level.spawnDrop === 'object') {
        return {
            heightOffset: level.spawnDrop.heightOffset ??
                defaults.heightOffset,
            downwardVelocity: level.spawnDrop.downwardVelocity ??
                defaults.downwardVelocity,
        };
    }
    return {
        heightOffset: defaults.heightOffset,
        downwardVelocity: defaults.downwardVelocity,
    };
}

// Which player-centred HUD elements a level shows (Bill, 30 Dec
// 2026): thrust meter, combo, rotations, trick notifications, and
// the time/score row under the thrust bar. Everything defaults on;
// a level declares hudElements overrides to switch elements on
// gradually through the tutorials. The resolved set is copied into
// gameState.hudElements on level reset.
const hudElementNames = [
    'thrust', 'combo', 'rotations', 'notifications', 'time', 'score',
];

function hudElementsForLevel(level) {
    const elements = {};
    for (const name of hudElementNames) {
        elements[name] = true;
    }
    const declared = level && level.hudElements;
    if (declared && typeof declared === 'object') {
        for (const name of hudElementNames) {
            if (typeof declared[name] === 'boolean') {
                elements[name] = declared[name];
            }
        }
    }
    return elements;
}

// Which trick notifications a level shows (Bill, 2 Jan 2027): a
// tutorial shows only the skill it teaches — T4 checkpoints, T5
// Impact — not every skill the physics happens to award. A level
// declares visibleNotifications to restrict them; undeclared means
// all of them (null). Copied into gameState on level reset, and
// cleared in high-score challenge mode, where the full UI returns.
const notificationCategories = [
    'faceTouch', 'allSixFaces', 'impact', 'rotations',
    'fallPenalty', 'checkpoint', 'checkpointsMissing', 'edgeLanding',
];

function visibleNotificationsForLevel(level) {
    const declared = level && level.visibleNotifications;
    if (!Array.isArray(declared)) {
        return null;
    }
    return declared.filter((name) =>
        notificationCategories.includes(name));
}

function validateLevelDefinition(level) {
    const errors = [];
    const add = (message) => errors.push(message);
    if (!level || typeof level !== 'object') {
        return ['level definition must be an object'];
    }

    const idMatch = typeof level.id === 'string' ?
        level.id.match(/^([TEMH])([1-9]\d*)$/) : null;
    if (!idMatch) {
        add('id must be T, E, M or H followed by a positive sequence number');
    }
    const category = categoryById.get(level.category);
    if (!category) {
        add('category must be tutorial, easy, medium or hard');
    } else if (idMatch && categoryByPrefix.get(idMatch[1]) !== category) {
        add('id prefix must match category');
    }
    if (!categoryById.has(level.difficulty)) {
        add('difficulty must be tutorial, easy, medium or hard');
    }
    if (!Number.isInteger(level.number) || level.number <= 0) {
        add('number must be a positive integer (legacy records identity)');
    }
    if (typeof level.name !== 'string' || !level.name.trim()) {
        add('name must be a non-empty string');
    }
    if (!Number.isInteger(level.version) || level.version <= 0) {
        add('version must be a positive integer');
    }
    for (const field of ['descriptionKey', 'objectiveKey', 'introKey',
        'environment', 'environmentFormat']) {
        if (typeof level[field] !== 'string' || !level[field].trim()) {
            add(`${field} must be a non-empty string`);
        }
    }
    if (!(level.timeLimitSeconds === null ||
        (isFiniteNumber(level.timeLimitSeconds) &&
            level.timeLimitSeconds > 0))) {
        add('timeLimitSeconds must be null (no timer) or a positive number');
    }
    if (level.faceTouches !== undefined &&
        !['normal', 'all'].includes(level.faceTouches)) {
        add("faceTouches must be 'normal' or 'all' when declared");
    }
    if (level.introScreens !== undefined) {
        const validScreen = (screen) => screen &&
            typeof screen.headingKey === 'string' &&
            screen.headingKey.trim() &&
            ((typeof screen.bodyKey === 'string' &&
                screen.bodyKey.trim()) ||
            (typeof screen.mobileBodyKey === 'string' &&
                screen.mobileBodyKey.trim() &&
                typeof screen.desktopBodyKey === 'string' &&
                screen.desktopBodyKey.trim()));
        if (!Array.isArray(level.introScreens) ||
            level.introScreens.length === 0 ||
            level.introScreens.some((screen) => !validScreen(screen))) {
            add('introScreens must be a non-empty array of ' +
                '{headingKey, bodyKey} or {headingKey, mobileBodyKey, ' +
                'desktopBodyKey} when declared');
        }
    }
    for (const block of level.blocks || []) {
        if (!block.motion) continue;
        const motion = block.motion;
        const lateral = ['x', 'z'].includes(motion.axis) &&
            isFiniteNumber(motion.amplitude) && motion.amplitude > 0;
        const spinning = ['x', 'y', 'z'].includes(motion.spin);
        if (!lateral && !spinning) {
            add(`block ${block.id} motion needs axis+amplitude or ` +
                `spin 'x'|'y'|'z'`);
        }
        if (!isFiniteNumber(motion.periodSeconds) ||
            motion.periodSeconds <= 0) {
            add(`block ${block.id} motion needs a positive periodSeconds`);
        }
    }
    if (!isFiniteNumber(level.fallPenaltyPercent) ||
        level.fallPenaltyPercent < 0) {
        add('fallPenaltyPercent must be a non-negative number');
    }
    if (level.fallPenaltyMinimum !== undefined &&
        (!isFiniteNumber(level.fallPenaltyMinimum) ||
            level.fallPenaltyMinimum < 0)) {
        add('fallPenaltyMinimum must be a non-negative number when declared');
    }
    if (!level.spawn || !['x', 'y', 'z'].every(
        (axis) => isFiniteNumber(level.spawn[axis]))) {
        add('spawn must have finite x, y and z');
    }
    if (level.spawnDrop !== undefined &&
        level.spawnDrop !== false && level.spawnDrop !== true) {
        const drop = level.spawnDrop;
        const validField = (value) => value === undefined ||
            (isFiniteNumber(value) && value >= 0);
        if (!drop || typeof drop !== 'object' ||
            !validField(drop.heightOffset) ||
            !validField(drop.downwardVelocity)) {
            add('spawnDrop must be false, true, or ' +
                '{heightOffset, downwardVelocity} with non-negative ' +
                'numbers when declared');
        }
    }

    if (level.hudElements !== undefined) {
        const declared = level.hudElements;
        const valid = declared && typeof declared === 'object' &&
            !Array.isArray(declared) &&
            Object.entries(declared).every(([name, value]) =>
                hudElementNames.includes(name) &&
                typeof value === 'boolean');
        if (!valid) {
            add('hudElements must be an object of boolean ' +
                hudElementNames.join('/') + ' flags when declared');
        }
    }

    if (level.visibleNotifications !== undefined) {
        const declared = level.visibleNotifications;
        const valid = Array.isArray(declared) &&
            declared.every((name) =>
                notificationCategories.includes(name));
        if (!valid) {
            add('visibleNotifications must be an array of ' +
                notificationCategories.join('/') +
                ' categories when declared');
        }
    }

    const completion = level.completion;
    if (!completion || typeof completion !== 'object') {
        add('completion criteria must be declared');
    } else {
        if (typeof completion.requiresGoal !== 'boolean') {
            add('completion.requiresGoal must be a boolean');
        }
        if (!(completion.minimumScore === null ||
            isFiniteNumber(completion.minimumScore))) {
            add('completion.minimumScore must be null or a finite number');
        }
        if (!(completion.minimumCombo === null ||
            (isFiniteNumber(completion.minimumCombo) &&
                completion.minimumCombo > 0))) {
            add('completion.minimumCombo must be null or a positive number');
        }
        if (!Array.isArray(completion.requiredEvents) ||
            completion.requiredEvents.some((event) =>
                typeof event !== 'string' || !event.trim())) {
            add('completion.requiredEvents must be an array of event names');
        }
        const criteria = completionCriteria(level);
        const hasCriterion = criteria.requiresGoal ||
            criteria.minimumScore !== null ||
            criteria.minimumCombo !== null ||
            criteria.requiredEvents.length > 0;
        if (!hasCriterion) {
            add('level must declare at least one completion criterion');
        }
        if (level.category === 'tutorial') {
            if (!criteria.requiresGoal) {
                add('tutorial levels must require reaching the goal');
            }
            if (criteria.requiredEvents.length === 0) {
                add('tutorial levels must require a definable event sequence');
            }
            if (level.timeLimitSeconds !== null) {
                add('tutorial levels must have no timer');
            }
        } else if (criteria.requiresGoal) {
            if (!isFiniteNumber(level.timeLimitSeconds)) {
                add('normal goal levels must have a time limit');
            }
        } else {
            // Trick structure: minimum score, no goal, within the time.
            if (criteria.minimumScore === null) {
                add('levels with no goal must declare a minimum score');
            }
            if (!isFiniteNumber(level.timeLimitSeconds)) {
                add('levels with no goal must have a time limit');
            }
        }
    }

    if (!Array.isArray(level.blocks) || level.blocks.length === 0) {
        add('blocks must be a non-empty array');
    } else {
        const blockIds = new Set();
        for (const block of level.blocks) {
            if (!block || typeof block.id !== 'string' || !block.id.trim()) {
                add('every block must have a non-empty id');
            } else if (blockIds.has(block.id)) {
                add(`duplicate block id: ${block.id}`);
            } else {
                blockIds.add(block.id);
            }
            if (!block || typeof block.type !== 'string' || !block.type.trim()) {
                add('every block must have a type');
            }
            for (const field of ['x', 'z', 'width', 'depth', 'top']) {
                if (!block || !isFiniteNumber(block[field])) {
                    add(`block ${block && block.id} must have finite ${field}`);
                }
            }
        }
        const count = (type) => level.blocks.filter(
            (block) => block && block.type === type).length;
        if (count('start') !== 1) {
            add('level must have exactly one start block');
        }
        const requiresGoal = completionCriteria(level).requiresGoal;
        if (requiresGoal && count('finish') !== 1) {
            add('goal levels must have exactly one finish block');
        }
        if (!requiresGoal && count('finish') !== 0) {
            add('levels with no goal must not have a finish block');
        }
    }

    return errors;
}

function validateCatalogue(levelsToValidate = catalogue) {
    const errors = [];
    if (!Array.isArray(levelsToValidate) || levelsToValidate.length === 0) {
        return ['catalogue must contain at least one level'];
    }
    const ids = new Set();
    const numbers = new Set();
    const sequences = new Set();
    for (const level of levelsToValidate) {
        const label = level && level.id ? level.id : '(missing id)';
        for (const error of validateLevelDefinition(level)) {
            errors.push(`${label}: ${error}`);
        }
        if (level && ids.has(level.id)) {
            errors.push(`${label}: duplicate level id`);
        }
        if (level) ids.add(level.id);
        if (level && numbers.has(level.number)) {
            errors.push(`${label}: duplicate legacy level number ${level.number}`);
        }
        if (level) numbers.add(level.number);
        const sequence = level && `${level.category}:${level.id}`;
        if (level && sequences.has(sequence)) {
            errors.push(`${label}: duplicate category sequence`);
        }
        if (level) sequences.add(sequence);
    }
    return errors;
}

function listLevels() {
    return [...catalogue];
}

function getLevelById(id) {
    if (typeof id !== 'string') return null;
    const normalised = id.trim().toUpperCase();
    return catalogue.find((level) => level.id === normalised) || null;
}

function getLevelByNumber(number) {
    return catalogue.find((level) => level.number === number) || null;
}

function levelsByCategory() {
    const grouped = {};
    for (const category of levelCategories) {
        grouped[category.id] = catalogue.filter(
            (level) => level.category === category.id);
    }
    return grouped;
}

function resolveLevel(levelOrIdOrNumber) {
    if (levelOrIdOrNumber && typeof levelOrIdOrNumber === 'object') {
        return levelOrIdOrNumber;
    }
    if (typeof levelOrIdOrNumber === 'string') {
        return getLevelById(levelOrIdOrNumber);
    }
    return getLevelByNumber(levelOrIdOrNumber);
}

let levels = {
    categories: levelCategories,
    listLevels,
    getLevelById,
    getLevelByNumber,
    levelsByCategory,
    validateLevelDefinition,
    validateCatalogue,
    completionCriteria,
    completionMode,
    derivedLevelLabel,
    introScreensForLevel,
    spawnDropForLevel,
    hudElementsForLevel,
    hudElementNames,
    visibleNotificationsForLevel,
    notificationCategories,

    // Legacy numeric lookup for existing callers/records. Unknown levels
    // return null rather than silently substituting First Steps.
    getLevel: function(level) {
        return getLevelByNumber(level);
    },

    eMapNameForLevel: function(level) {
        const resolved = resolveLevel(level);
        return resolved ? resolved.environment : null;
    },

    eMapFormatForLevel: function(level) {
        const resolved = resolveLevel(level);
        return resolved ? resolved.environmentFormat : null;
    },
};

export {
    levels,
    tutorialOne,
    tutorialTwo,
    tutorialThree,
    tutorialFour,
    tutorialFive,
    levelOne,
    levelTwo,
    levelThree,
    levelFour,
    catalogue,
    levelCategories,
    listLevels,
    getLevelById,
    getLevelByNumber,
    levelsByCategory,
    validateLevelDefinition,
    validateCatalogue,
    completionCriteria,
    completionMode,
    derivedLevelLabel,
    introScreensForLevel,
    spawnDropForLevel,
    hudElementsForLevel,
    hudElementNames,
    visibleNotificationsForLevel,
    notificationCategories,
};
