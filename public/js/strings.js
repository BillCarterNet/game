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
        thrustModeVelocity: 'Thrust: velocity (tap for impulse)',
        thrustModeImpulse: 'Thrust: impulse (tap for velocity)',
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
        cameraFollow: 'Camera follow',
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
        thrustModeVelocity: 'Thrust: velocity (tap for impulse)',
        thrustModeImpulse: 'Thrust: impulse (tap for velocity)',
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
        },
        T2: {
            description: 'Tutorial: thrust up to the high gold finish block.',
            objective: 'Reach the gold finish block. No timer — take your time.',
            intro: 'Tap thrust to climb to the gold finish. Tapping before you start falling keeps your momentum; if the meter runs dry, land to refill it faster.',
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
            intro: 'The route swings left and right this time. Watch the slippery block after the first checkpoint.',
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
        goalHeight: 'Goal height',
        goalSpeed: 'Goal speed',
        totalBonus: 'Total bonus',
        totalScore: 'Total score',
        seconds: '{value}s',
        multiplier: 'x{value}',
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
