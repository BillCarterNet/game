import { htmlSetup } from './htmlSetup.js';
import { cssSetup } from './cssSetup.js';
import { newPlayer } from './newPlayer.js';
import { gameState } from './gameState.js';

let hud = {

    write: function() {

        htmlSetup.writeHudValue('playerLevel', gameState.level);
        htmlSetup.writeHudValue('playerScore', gameState.score);
        const scoreLabel = document.getElementById('playerScoreLabel');
        if (scoreLabel) {
            scoreLabel.innerText = gameState.levelComplete &&
                (gameState.completionScreen || 1) > 1 ?
                'Total score' : 'Session score';
        }
        htmlSetup.writeHudValue(
            'timeRemaining',
            Math.max(0, gameState.timeRemainingSeconds).toFixed(1)
        );
        cssSetup.displayThrust(newPlayer.getThrust());

    },
}

export {hud};
