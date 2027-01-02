import { gameState } from './gameState.js?v=20270102-1722';
import { newPlayer } from './newPlayer.js?v=20270102-1722';
import { isFrontendScreen } from './frontendState.js?v=20270102-1722';

// Secondary keys only. Movement, thrust and starting/restarting
// are handled in eventHandlers.js.
let keyPresses = {
    process: function() {
        window.addEventListener('keydown', function(event) {

            if (event.repeat) {
                return;
            }

            if (
                event.target && event.target.closest &&
                event.target.closest('input, select, textarea')
            ) {
                return;
            }

            if (event.code === 'KeyF') {
                gameState.debug = !gameState.debug;
                document.getElementById('debugHud').hidden = !gameState.debug;

                if (gameState.debug) {
                    newPlayer.addDebugAxesToPlayer();
                } else {
                    newPlayer.removeDebugAxesFromPlayer();
                }
            }

            // Debug panel toggle stays available; gameplay/debug
            // shortcuts must not act behind front-end or intro
            // screens (G would otherwise leave the run paused).
            if ((isFrontendScreen(gameState.screen) ||
                gameState.screen === 'levelIntro') &&
                event.code !== 'KeyF') {
                return;
            }

            if (event.code === 'KeyG') {
                gameState.paused = !gameState.paused;
                gameState.stepFrames = 0;
            }
            if (gameState.paused && event.code === 'KeyH') {
                gameState.stepFrames = (gameState.stepFrames || 0) + 1;
            }
            if (gameState.paused && event.code === 'KeyJ') {
                gameState.stepFrames = (gameState.stepFrames || 0) + 10;
            }
            if (event.code === 'KeyT' && gameState.gameRunning) {
                gameState.frontendAction = {action: 'toggleCameraFollow'};
            }

        });
    }
};

export {keyPresses};
