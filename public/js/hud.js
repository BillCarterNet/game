import { htmlSetup } from './htmlSetup.js?v=20261231-1121';
import { cssSetup } from './cssSetup.js?v=20261231-1121';
import { newPlayer } from './newPlayer.js?v=20261231-1121';
import { gameState } from './gameState.js?v=20261231-1121';
import { gameConfig } from './gameConfig.js?v=20261231-1121';

let hud = {

    write: function() {

        // Session score at the left end of the thrust bar (Bill,
        // 30 Dec 2026). Score can be fractional internally (impact
        // points, fall penalty percentage); always display a whole
        // number. Abbreviating large scores (23K) is a later thought;
        // full numbers for now.
        htmlSetup.writeHudValue(
            'playerScore',
            Math.round(gameState.score).toLocaleString('en-GB')
        );
        // Remaining time at the right end: white, scaling to red as
        // it approaches zero over the warning window.
        const remaining = gameState.timeRemainingSeconds;
        htmlSetup.writeHudValue(
            'timeRemaining',
            remaining === null ? '—' :
                Math.max(0, remaining).toFixed(1)
        );
        const timeElement = document.getElementById('timeRemaining');
        if (timeElement) {
            const warning = gameConfig.hud.timeWarningSeconds;
            const fraction = remaining === null ? 1 :
                Math.min(1, Math.max(0, remaining / warning));
            const greenBlue = Math.round(255 * fraction);
            timeElement.style.color =
                `rgb(255, ${greenBlue}, ${greenBlue})`;
        }
        cssSetup.displayThrust(
            newPlayer.getThrust(),
            gameConfig.player.thrust.activationCost
        );

    },
}

export {hud};
