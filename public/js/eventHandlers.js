import {newPlayer} from './newPlayer.js';
import { gameState } from './gameState.js';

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

    if (event.code === 'Space' && !gameState.gameRunning) {
        event.preventDefault();
        if (!event.repeat) {
            gameState.startRequested = true;
        }
        return;
    }

    if (event.code === 'Enter' || event.code === 'KeyR') {
        if (!event.repeat && (!gameState.gameRunning || event.code === 'KeyR')) {
            gameState.startRequested = true;
        }
        return;
    }

    const direction = movementKeys[event.code];
    if (direction) {
        event.preventDefault();
        if (gameState.gameRunning) {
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

function setupTouchControls() {

    document.querySelectorAll('[data-control]').forEach(function(button) {

        const control = button.getAttribute('data-control');

        button.addEventListener('pointerdown', function(event) {
            event.preventDefault();
            button.setPointerCapture(event.pointerId);

            if (!gameState.gameRunning) {
                gameState.startRequested = true;
                return;
            }

            setDirection(control, 1);
        });

        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(type) {
            button.addEventListener(type, function(event) {
                event.preventDefault();
                setDirection(control, 0);
            });
        });

    });

    const messageArea = document.getElementById('messageArea');
    if (messageArea) {
        messageArea.addEventListener('click', function() {
            if (!gameState.gameRunning) {
                gameState.startRequested = true;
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
