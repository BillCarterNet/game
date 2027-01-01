// Player-facing text (en-GB). Debug text intentionally stays in code.
// Keys are stable identifiers for future localisation; use {name}
// placeholders rather than concatenating translated sentence fragments.

export const strings = {
    hud: {
        thrust: 'Thrust',
        sessionScore: 'Session score',
        totalScore: 'Total score',
        level: 'Level',
        timeLeft: 'Time left',
        combo: 'combo',
        rotations: 'rotations',
        respawn: 'Respawn',
    },
    controls: {
        movementJoystick: 'Movement joystick',
        holdToThrust: 'Hold to thrust',
        thrustButton: 'THRUST',
        back: 'Back',
        next: 'Next',
        end: 'End',
        start: 'Start',
    },
    levelIntro: {
        progress: '{current} of {total}',
    },
    title: {
        logo: 'BLOCK',
        mobileStart: 'Tap to continue',
        desktopStart: 'Press Enter to continue',
        mobileControls: 'Joystick to move · hold THRUST to thrust',
        desktopControls: 'WASD / arrow keys to move · Space to thrust · R to restart',
        testing: 'Testing',
        unlockAll: 'Unlock all levels',
        allUnlocked: 'All levels unlocked',
        resetProgress: 'Reset progress',
        resetProgressConfirm: 'Tap again to reset progress',
        progressReset: 'Progress reset',
    },
    menu: {
        play: 'PLAY {level}',
        levelSelect: 'LEVEL SELECT',
        achievements: 'ACHIEVEMENTS',
        options: 'OPTIONS',
        back: 'Back',
        selectedLevel: '{level} — {name}',
    },
    levelSelect: {
        title: 'LEVEL SELECT',
        tutorial: 'Tutorials',
        easy: 'Easy',
        medium: 'Medium',
        hard: 'Hard',
        noLevelsYet: 'No levels yet',
        completed: 'Completed',
        locked: 'Locked',
        available: 'Available',
        select: 'SELECT',
        highScore: 'High score: {score}',
        bestTime: 'Best time: {seconds}s',
        noRecord: 'No record yet',
        requirementCompleteAllTutorials:
            'Complete all tutorials to unlock',
        requirementCompleteAllEasy: 'Complete all Easy levels to unlock',
        requirementCompleteAllMedium:
            'Complete all Medium levels to unlock',
        requirementCompleteLevel: 'Complete {level} to unlock',
    },
    achievements: {
        title: 'ACHIEVEMENTS',
        locked: 'Locked',
        unlocked: 'Unlocked',
        progress: '{current}/{total}',
        allTutorials: {
            name: 'Tutorial Graduate',
            description: 'Complete all tutorial levels.',
        },
        comboX5: {
            name: 'Combo x5',
            description: 'Bank a combo with a x5 multiplier.',
        },
    },
    options: {
        title: 'OPTIONS',
        on: 'On',
        off: 'Off',
        audioLater: 'Music and sound options will arrive with the audio.',
        mobileControls: 'Joystick to move · hold THRUST to thrust',
        desktopControls: 'WASD / arrow keys to move · Space to thrust · R to restart',
        testing: 'Testing',
        unlockAll: 'Unlock all levels',
        allUnlocked: 'All levels unlocked',
        resetProgress: 'Reset progress',
        resetProgressConfirm: 'Tap again to reset progress',
        progressReset: 'Progress reset',
    },
    gameOverMenu: {
        retry: 'Retry',
        mainMenu: 'Main Menu',
    },
    start: {
        levelTitle: 'Level {level}: {name}',
        level1Name: 'First Steps',
        goal: 'Reach the gold finish block before the timer runs out.',
        mobileMove: '<strong>Joystick</strong> — move',
        mobileThrust: '<strong>Hold THRUST</strong> — thrust',
        desktopMove: '<strong>WASD / arrow keys</strong> — move',
        desktopThrust: '<strong>Space</strong> — thrust',
        desktopRestart: '<strong>R</strong> — restart',
        blockGuide: 'Falling breaks your combo and costs points.',
        mobileStart: '<strong>Tap here to start</strong>',
        desktopStart: '<strong>Press Enter to start</strong>',
    },
    levels: {
        T1: {
            description: 'Tutorial: cross the gap to the gold finish block.',
            objective: 'Reach the gold finish block. No timer — take your time.',
            intro: 'Move towards the gold finish and tap thrust to maintain your height. Each tap costs thrust; landing refills it faster.',
            introControlsHeading: 'Controls',
            introControlsMobile: 'Use the joystick to move the block, pushing it further to move faster. Tap or hold THRUST to thrust upwards.',
            introControlsDesktop: 'Use WASD or the arrow keys to move the block. Tap or hold Space to thrust upwards.',
            introThrustHeading: 'Thrust',
            introThrustMobile: 'Tap THRUST for a short upward impulse. Hold THRUST to keep thrusting while you hold it.',
            introThrustDesktop: 'Tap Space for a short upward impulse. Hold Space to keep thrusting while you hold it.',
            introThrustMeterHeading: 'Thrust meter',
            introThrustMeter: 'Make sure to keep an eye on how much thrust you have in the segmented bar under the block. Thrust always regens but is faster when you are landed.',
            introObjectiveHeading: 'Objective',
            introObjective: 'Cross the gap to the gold finish block, tapping thrust to maintain your height. There is no timer and falling only respawns you, so take your time.',
        },
        T2: {
            description: 'Tutorial: thrust up to the high gold finish block.',
            objective: 'Reach the gold finish block. No timer — take your time.',
            introHeading: 'Thrusting Up',
            intro: 'Rapidly tap thrust to climb vertically. Once high enough move forward onto the goal.',
        },
        T5: {
            description: 'Tutorial: your first trick — an impact landing.',
            objective: 'Fall onto the gold finish block. No timer — take your time.',
            introHeading: 'First Trick',
            intro: 'Interacting with blocks allows you to perform tricks. If you hit a block hard enough, you will perform an Impact trick.',
            introImpactHeading: 'Impact',
            introImpact: 'When you perform a trick, you will see the name of the trick and the points awarded below you. Fall off the block to the right and perform an Impact on the goal.',
        },
        E1: {
            description: 'Three flat blocks in space. A gentle start.',
            objective: 'Reach the gold finish block before the timer runs out.',
            intro: 'Cross the three blocks and reach the gold finish. Thrust gives an impulse; landing refills it faster.',
        },
        E2: {
            description: 'Widely spaced angled blocks, up to 45 degrees, with one checkpoint.',
            objective: 'Reach the gold finish block before the timer runs out.',
            intro: 'Every block can score face touches. Mind the steep angles.',
        },
        E4: {
            description: 'Orange blocks slide and spin under an acid sunset.',
            objective: 'Reach the gold finish block before the timer runs out.',
            intro: 'Orange blocks move: ride the sliding ones, and mind the spinner.',
        },
        E3: {
            description: 'A sideways route through the woodland skybox, with two checkpoints.',
            objective: 'Reach the gold finish block before the timer runs out.',
            intro: 'The route swings left and right this time, and the blocks are at some wild angles. One of them is a wall.',
        },
    },
    completion: {
        scoreBreakdown: 'Score breakdown',
        rotations: 'Rotations',
        faceTouches: 'Face touches',
        edgeLandings: 'Edge landings',
        impacts: 'Impacts',
        checkpoints: 'Checkpoints',
        fallPenalties: 'Fall penalties',
        comboLost: 'Combo lost (unbanked, not deducted)',
        sessionScore: 'Session score',
        bonus: 'Bonus',
        timeRemaining: 'Time remaining',
        sixFaceTouches: '6 face touches',
        goalCentre: 'Goal centre',
        goalAlignment: 'Goal alignment',
        degrees: '{value}°',
        totalBonus: 'Total bonus',
        totalScore: 'Total score',
        seconds: '{value}s',
        multiplier: 'x{value}',
        tutorialComplete: 'Tutorial complete!',
        highScoresUnlocked: 'High scores unlocked!',
        highScoresUnlockedBody:
            'All tutorials complete. Tutorial replays now count ' +
            'towards high scores.',
        tutorialsRemaining:
            'Complete all tutorials to unlock high scores.',
        nextLevel: 'Next Level',
        replay: 'Replay',
        mainMenu: 'Main Menu',
    },
    records: {
        record: 'Record',
        thisRun: 'This run',
        best: 'Best',
        totalScore: 'Total score',
        fastestTime: 'Fastest time',
        bestCombo: 'Best combo',
        highestMultiplier: 'Highest multiplier',
        new: '(new) ',
        old: '(old) ',
        missing: '—',
    },
    gameOver: {
        checkpointsMissing: 'Checkpoints missing!',
        reachedFinishEarly: 'You reached the finish before all checkpoints.',
        scoreNotCounted: 'Score not counted.',
        outOfTime: 'Out of time',
        sessionScore: 'Session score: {score}',
        mobileTryAgain: '<strong>Tap here to try again</strong>',
        desktopTryAgain: '<strong>Press Enter to try again</strong>',
    },
    notifications: {
        faceTouch: '{category} face {count}/6',
        faceTop: 'top',
        faceSide: 'side',
        faceBottom: 'bottom',
        allSixFaces: 'All six faces!',
        impact: 'Impact',
        rotations: 'Rotations x{count}',
        fallPenalty: 'Fall penalty',
        checkpoint: 'Checkpoint {visited}/{required}',
        checkpointsMissing: 'Checkpoints missing!',
        edgeLanding: 'Edge landing',
        points: '{points} pts',
        signedPoints: '{sign}{points}',
    },
    loading: {
        title: 'A Game by Bill Carter',
        loading: 'LOADING',
        couldNotStart: 'The game could not start',
        loadingFailed: 'Something went wrong while loading. ' +
            'Please reload the page and try again.',
        fileFailed: 'A required game file could not be loaded. ' +
            'Please check your connection, then reload the page.',
        startFailed: 'Something went wrong while starting the game. ' +
            'Please reload the page and try again.',
        reload: 'Reload',
    },
};

export function t(key, values = {}) {
    const text = key.split('.').reduce(
        (node, part) => node && node[part], strings
    );
    if (typeof text !== 'string') {
        return key;
    }
    return text.replace(/\{(\w+)\}/g, (match, name) =>
        values[name] === undefined ? match : String(values[name])
    );
}
