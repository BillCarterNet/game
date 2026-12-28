import { htmlSetup } from './htmlSetup.js';
import { cssSetup } from './cssSetup.js';
import { newPlayer } from './newPlayer.js';
import { gameState } from './gameState.js';
import { gameConfig } from './gameConfig.js';
import { t } from './strings.js';

let hud = {

    write: function() {

        htmlSetup.writeHudValue('playerLevel', gameState.selectedLevelId);
        // Score can be fractional internally (impact points, fall
        // penalty percentage); always display a whole number.
        htmlSetup.writeHudValue(
            'playerScore',
            Math.round(gameState.score).toLocaleString('en-GB')
        );
        const scoreLabel = document.getElementById('playerScoreLabel');
        if (scoreLabel) {
            scoreLabel.innerText = gameState.levelComplete &&
                (gameState.completionScreen || 1) > 1 ?
                t('hud.totalScore') : t('hud.sessionScore');
        }
        htmlSetup.writeHudValue(
            'timeRemaining',
            gameState.timeRemainingSeconds === null ? '—' :
                Math.max(0, gameState.timeRemainingSeconds).toFixed(1)
        );
        cssSetup.displayThrust(
            newPlayer.getThrust(),
            gameConfig.player.thrust.activationCost
        );

    },
}

export {hud};
