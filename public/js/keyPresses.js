import { gameState } from './gameState.js';
import { newPlayer } from './newPlayer.js';

// Secondary keys only. Movement, jumping, thrust and starting/restarting
// are handled in eventHandlers.js.
let keyPresses = {
    process: function() {
        window.addEventListener('keydown', function(event) {

            if (event.repeat) {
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

            if (event.code === 'KeyT') {
                gameState.objectFocus = !gameState.objectFocus;
            }

        });
    }
};

export {keyPresses};
