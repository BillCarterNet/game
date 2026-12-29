// Front-end screen state machine (pure, unit-tested).
// Title -> Main menu -> Level select / Achievements / Options / Game.
// Game over offers Retry and Main Menu; completion End returns to the
// main menu. Attract mode will hang off title idle time later.

const frontendScreens = [
    'title', 'mainMenu', 'levelSelect', 'achievements', 'options',
    'levelIntro', 'playing', 'levelComplete', 'gameOver',
];

const menuActions = ['play', 'levelSelect', 'achievements', 'options'];

function isFrontendScreen(screen) {
    return ['title', 'mainMenu', 'levelSelect', 'achievements', 'options']
        .includes(screen);
}

function transition(screen, action) {
    switch (screen) {
        case 'title':
            return action === 'continue' ? 'mainMenu' : screen;
        case 'mainMenu':
            if (action === 'play') return 'levelIntro';
            if (action === 'levelSelect') return 'levelSelect';
            if (action === 'achievements') return 'achievements';
            if (action === 'options') return 'options';
            if (action === 'back') return 'title';
            return screen;
        case 'levelSelect':
        case 'achievements':
        case 'options':
            return action === 'back' || action === 'selectLevel' ?
                'mainMenu' : screen;
        case 'levelIntro':
            if (action === 'start') return 'playing';
            if (action === 'back') return 'mainMenu';
            return screen;
        case 'playing':
            if (action === 'complete') return 'levelComplete';
            if (action === 'gameOver') return 'gameOver';
            return screen;
        case 'levelComplete':
            return action === 'end' ? 'mainMenu' : screen;
        case 'gameOver':
            if (action === 'retry') return 'levelIntro';
            if (action === 'mainMenu') return 'mainMenu';
            return screen;
        default:
            return 'title';
    }
}

function moveFocus(index, delta, count) {
    if (!count || count <= 0) return 0;
    return ((index + delta) % count + count) % count;
}

export {
    frontendScreens,
    isFrontendScreen,
    menuActions,
    moveFocus,
    transition,
};
