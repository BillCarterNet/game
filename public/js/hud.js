import { htmlSetup } from './htmlSetup.js?v=20261228-1550';
import { cssSetup } from './cssSetup.js?v=20261228-1550';
import { newPlayer } from './newPlayer.js?v=20261228-1550';
import { gameState } from './gameState.js?v=20261228-1550';
import { gameConfig } from './gameConfig.js?v=20261228-1550';
import { t } from './strings.js?v=20261228-1550';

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
