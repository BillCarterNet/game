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

    if (gameState.levelComplete &&
        ['Enter', 'Space', 'Escape', 'Backspace'].includes(event.code)) {
        event.preventDefault();
        if (!event.repeat) {
            gameState.completionNav =
                ['Escape', 'Backspace'].includes(event.code) ? 'back' : 'next';
        }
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

        if (!gameState.gameRunning) {
            gameState.startRequested = true;
        }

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

        if (!gameState.gameRunning) {
            gameState.startRequested = true;
        }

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

    const messageArea = document.getElementById('messageArea');
    if (messageArea) {
        messageArea.addEventListener('click', function() {
            if (!gameState.gameRunning && !gameState.levelComplete) {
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
