import {newPlayer} from './newPlayer.js?v=20270101-1954';
import { gameState } from './gameState.js?v=20270101-1954';
import { isFrontendScreen, menuActions, moveFocus } from './frontendState.js?v=20270101-1954';

const movementKeys = {
    KeyW: 'forward',
    ArrowUp: 'forward',
    KeyS: 'back',
    ArrowDown: 'back',
    KeyA: 'left',
    ArrowLeft: 'left',
    KeyD: 'right',
    ArrowRight: 'right',
    Space: 'up',
};

function setDirection(direction, value) {

    switch (direction) {
        case 'forward':
            newPlayer.setMoveDirectionForward(value);
            break;
        case 'back':
            newPlayer.setMoveDirectionBack(value);
            break;
        case 'left':
            newPlayer.setMoveDirectionLeft(value);
            break;
        case 'right':
            newPlayer.setMoveDirectionRight(value);
            break;
        case 'up':
            newPlayer.setMoveDirectionUp(value);
            break;
    }

}

function clearDirections() {

    ['forward', 'back', 'left', 'right', 'up'].forEach(function(direction) {
        setDirection(direction, 0);
    });

}

function isFormControl(event) {

    return event.target && event.target.closest &&
        event.target.closest('input, select, textarea');

}

function handleKeyDown(event) {

    if (isFormControl(event)) {
        return;
    }

    if (gameState.levelComplete &&
        ['Enter', 'Space', 'Escape', 'Backspace'].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) {
            gameState.completionNav =
                ['Escape', 'Backspace'].includes(event.code) ? 'back' : 'next';
        }
        return;
    }

    // Intro screens own the keyboard like the post-level screens:
    // Enter/Space clears the screen, Escape/Backspace goes back.
    // Movement/thrust keys do nothing here, so a held key cannot
    // skip a screen or start the run already thrusting.
    if (gameState.screen === 'levelIntro') {
        if (['Enter', 'Space', 'Escape', 'Backspace']
            .includes(event.code)) {
            event.preventDefault();
            if (!event.repeat) {
                gameState.introNav =
                    ['Escape', 'Backspace'].includes(event.code) ?
                        'back' : 'next';
            }
        }
        return;
    }

    // Front-end screens own the keyboard while they are showing.
    // Title waits for Enter or tap only (Space is thrust in game and
    // must not skip screens); menus add arrows/W/S, Enter/Space to
    // activate, Escape/Backspace to go back.
    if (isFrontendScreen(gameState.screen)) {
        if (gameState.screen === 'title') {
            if (event.code === 'Enter' && !event.repeat) {
                gameState.frontendAction = {action: 'continue'};
            } else if (event.code === 'Space') {
                event.preventDefault();
            }
            return;
        }
        if (['ArrowDown', 'KeyS'].includes(event.code) &&
            gameState.screen === 'mainMenu') {
            event.preventDefault();
            if (!event.repeat) {
                gameState.menuFocusIndex = moveFocus(
                    gameState.menuFocusIndex, 1, menuActions.length);
                gameState.frontendVersion++;
            }
            return;
        }
        if (['ArrowUp', 'KeyW'].includes(event.code) &&
            gameState.screen === 'mainMenu') {
            event.preventDefault();
            if (!event.repeat) {
                gameState.menuFocusIndex = moveFocus(
                    gameState.menuFocusIndex, -1, menuActions.length);
                gameState.frontendVersion++;
            }
            return;
        }
        if (['Enter', 'Space'].includes(event.code)) {
            event.preventDefault();
            if (!event.repeat && gameState.screen === 'mainMenu') {
                gameState.frontendAction = {
                    action: menuActions[gameState.menuFocusIndex] || 'play',
                };
            }
            return;
        }
        if (['Escape', 'Backspace'].includes(event.code)) {
            event.preventDefault();
            if (!event.repeat) {
                gameState.frontendAction = {action: 'back'};
            }
            return;
        }
        return;
    }

    if (gameState.gameOver) {
        if (event.code === 'Enter' && !event.repeat) {
            gameState.frontendAction = {action: 'retry'};
        } else if (['Escape', 'Backspace'].includes(event.code) &&
            !event.repeat) {
            gameState.frontendAction = {action: 'mainMenu'};
        } else if (event.code === 'Space') {
            event.preventDefault();
        }
        return;
    }

    if (event.code === 'Space' && !gameState.gameRunning) {
        event.preventDefault();
        return;
    }

    if (event.code === 'KeyR') {
        if (!event.repeat && gameState.gameRunning) {
            gameState.startRequested = true;
        }
        return;
    }

    const direction = movementKeys[event.code];
    if (direction) {
        event.preventDefault();
        // Ignore key repeats: a key pressed before play started
        // (menu/intro) and held into the run must not engage until
        // it is released and pressed again.
        if (!event.repeat && gameState.gameRunning) {
            setDirection(direction, 1);
        }
    }

}

function handleKeyUp(event) {

    if (isFormControl(event)) {
        return;
    }

    const direction = movementKeys[event.code];
    if (direction) {
        event.preventDefault();
        setDirection(direction, 0);
    }

}

function capturePointer(element, event) {

    try {
        element.setPointerCapture(event.pointerId);
    } catch (error) {
        // Pointer capture is a robustness aid, not a requirement for the
        // control to work. Some browsers reject it for an inactive pointer.
    }

}

function setupJoystick() {

    const joystick = document.getElementById('touchJoystick');
    const knob = document.getElementById('touchJoystickKnob');
    if (!joystick || !knob) {
        return;
    }

    const deadZone = 0.12;
    let activePointerId = null;

    function resetJoystick() {

        activePointerId = null;
        knob.style.transform = 'translate(-50%, -50%)';
        joystick.classList.remove('is-active');
        setDirection('left', 0);
        setDirection('right', 0);
        setDirection('forward', 0);
        setDirection('back', 0);

    }

    function updateJoystick(event) {

        const rect = joystick.getBoundingClientRect();
        const radius = Math.max(1, rect.width / 2);
        let x = (event.clientX - (rect.left + radius)) / radius;
        let y = (event.clientY - (rect.top + radius)) / radius;
        const length = Math.hypot(x, y);

        if (length > 1) {
            x /= length;
            y /= length;
        }

        const knobTravel = Math.max(0, radius - (knob.offsetWidth / 2) - 4);
        knob.style.transform =
            `translate(calc(-50% + ${x * knobTravel}px), ` +
            `calc(-50% + ${y * knobTravel}px))`;

        const magnitude = Math.min(1, length);
        const scaledMagnitude = magnitude <= deadZone
            ? 0
            : (magnitude - deadZone) / (1 - deadZone);
        const inputX = magnitude === 0 ? 0 : (x / magnitude) * scaledMagnitude;
        const inputY = magnitude === 0 ? 0 : (y / magnitude) * scaledMagnitude;

        setDirection('left', Math.max(0, -inputX));
        setDirection('right', Math.max(0, inputX));
        setDirection('forward', Math.max(0, -inputY));
        setDirection('back', Math.max(0, inputY));

    }

    joystick.addEventListener('pointerdown', function(event) {
        if (activePointerId !== null) {
            return;
        }

        event.preventDefault();
        activePointerId = event.pointerId;
        capturePointer(joystick, event);
        joystick.classList.add('is-active');

        updateJoystick(event);
    });

    joystick.addEventListener('pointermove', function(event) {
        if (event.pointerId !== activePointerId) {
            return;
        }

        event.preventDefault();
        updateJoystick(event);
    });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(type) {
        joystick.addEventListener(type, function(event) {
            if (event.pointerId !== activePointerId) {
                return;
            }

            event.preventDefault();
            resetJoystick();
        });
    });

    window.addEventListener('blur', resetJoystick, false);

}

function setupThrustButton() {

    const button = document.getElementById('touchThrustButton');
    if (!button) {
        return;
    }

    let activePointerId = null;

    function resetThrust() {

        activePointerId = null;
        button.classList.remove('is-active');
        setDirection('up', 0);

    }

    button.addEventListener('pointerdown', function(event) {
        if (activePointerId !== null) {
            return;
        }

        event.preventDefault();
        activePointerId = event.pointerId;
        capturePointer(button, event);
        button.classList.add('is-active');

        setDirection('up', 1);
    });

    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(type) {
        button.addEventListener(type, function(event) {
            if (event.pointerId !== activePointerId) {
                return;
            }

            event.preventDefault();
            resetThrust();
        });
    });

    window.addEventListener('blur', resetThrust, false);

}

function setupTouchControls() {

    setupJoystick();
    setupThrustButton();

    const frontendScreen = document.getElementById('frontendScreen');
    if (frontendScreen) {
        frontendScreen.addEventListener('click', function(event) {
            // Title tap continues to the main menu. Menu buttons handle
            // their own clicks in frontend.js and stop propagation.
            if (gameState.screen === 'title' &&
                !event.target.closest('[data-frontend-action]')) {
                gameState.frontendAction = {action: 'continue'};
            }
        });
    }

}

let eventHandlers = {

    setup: function() {

        window.addEventListener('keydown', handleKeyDown, false);
        window.addEventListener('keyup', handleKeyUp, false);
        window.addEventListener('blur', clearDirections, false);
        setupTouchControls();

    }

}

export {eventHandlers};
