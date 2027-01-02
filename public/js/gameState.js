let gameState = {

    preGame: false,
    screen: 'title',
    menuFocusIndex: 0,
    frontendVersion: 0,
    titleIdleSeconds: 0,
    gameRunning: false,
    levelComplete: false,
    gameOver: false,
    debug: false,
    objectFocus: true,
    pausePhysics: false,
    startRequested: false,
    frontendAction: null,
    completionNav: null,
    simpleCompletion: false,
    highScoresJustUnlocked: false,
    introNav: null,
    introScreens: [],
    introScreenIndex: 0,
    introNavReadyAt: 0,
    introLevelLabel: '',

    level: 1,
    selectedLevelId: 'E1',
    loadedLevelId: null,
    levelLoadCount: 0,
    levelLoading: false,
    score: 0,
    frame: 0,
    // Which player-centred HUD elements are shown. Resolved from
    // the level definition on reset (levels.hudElementsForLevel);
    // defaults to everything on.
    hudElements: {
        thrust: true, combo: true, rotations: true,
        notifications: true, time: true, score: true,
    },
    // Which trick notifications show; null means all of them.
    // Resolved from the level on reset
    // (levels.visibleNotificationsForLevel).
    visibleNotifications: null,
    // Per-checkpoint scoring contributions this run, in the order
    // passed, for the tutorial completion breakdown (Bill,
    // 2 Jan 2027). Cleared on level reset.
    checkpointBreakdown: [],

    gameTime: 0,
    gameTimeDelta: 0,
    levelElapsedSeconds: 0,
    timeRemainingSeconds: 0,
    completionTimeSeconds: 0,
    checkpointReached: false,
    resetGraceSeconds: 0,
    respawnLockoutSeconds: 0,

    collisionImpulse: 0,
    collisionImpulseMax: 0,

    fps: 0,
    fpsMax: 0,
    fpsMin: 0,
    fpsHistory: [],
    fpsHistoryCounter: 0,

    initFpsHistory: function() {

        for(let i = 0 ; i < 50 ; i++) {

            this.fpsHistory[i] = 0;

        }

    },

    writeFpsHistory: function() {

        this.fpsHistory.unshift(this.fps);
        this.fpsHistory.pop();

    },

};

export{gameState};
