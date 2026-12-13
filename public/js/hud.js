import { htmlSetup } from './htmlSetup.js';
import { cssSetup } from './cssSetup.js';
import { newPlayer } from './newPlayer.js';
import { gameState } from './gameState.js';

let hud = {

    write: function() {

        htmlSetup.writeHudValue('playerLevel', gameState.level);
        htmlSetup.writeHudValue('playerScore', gameState.score);
        htmlSetup.writeHudValue('playerFalls', gameState.falls);
        htmlSetup.writeHudValue(
            'timeRemaining',
            Math.max(0, gameState.timeRemainingSeconds).toFixed(1)
        );
        cssSetup.displayHealth(newPlayer.getHealth());
        cssSetup.displayThrust(newPlayer.getThrust());

    },
}

export {hud};
