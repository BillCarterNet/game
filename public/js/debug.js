import { htmlSetup } from './htmlSetup.js?v=20261229-2341';
import { cssSetup } from './cssSetup.js?v=20261229-2341';
import { gameState } from './gameState.js?v=20261229-2341';

let debug = {
    
    write: function(gameplayEvents, scoring, rotation, awards) {

        htmlSetup.writeDebugValue('collision_row_0_col_0', 'Impulse');
        htmlSetup.writeDebugValue('collision_row_0_col_1', gameState.collisionImpulse.toFixed(2).toString());
        htmlSetup.writeDebugValue('collision_row_1_col_0', 'ImpulseMax');
        htmlSetup.writeDebugValue('collision_row_1_col_1', gameState.collisionImpulseMax.toFixed(2).toString());
        htmlSetup.writeDebugValue('collision_row_2_col_0', 'Contacts');
        htmlSetup.writeDebugValue(
            'collision_row_2_col_1',
            gameplayEvents ? gameplayEvents.getActiveContacts().length : 0
        );
        htmlSetup.writeDebugValue('collision_row_3_col_0', 'Airborne');
        htmlSetup.writeDebugValue(
            'collision_row_3_col_1',
            gameplayEvents ? gameplayEvents.isAirborne() : ''
        );

        const eventsElement = document.getElementById('gameplayEvents');
        if (eventsElement && gameplayEvents && gameState.debug) {
            const active = gameplayEvents.getActiveContacts()
                .map((contact) =>
                    `contact ${contact.blockId} ${contact.face} ` +
                    `${Math.round(contact.confidence * 100)}%`)
                .join('\n');
            const recent = gameplayEvents.getRecentEvents().slice(-8)
                .map((event) => {
                    const target = event.blockId ? ` ${event.blockId}` : '';
                    const face = event.face ? ` ${event.face}` : '';
                    return `#${event.sequence} ${event.type}${target}${face}`;
                })
                .join('\n');
            eventsElement.innerText =
                [active, recent].filter(Boolean).join('\n') ||
                'No gameplay events yet.';
        }

        const scoringState = scoring ? scoring.getState() : null;
        const scoringRows = [
            ['Banked', scoringState ? scoringState.bankedScore : 0],
            ['Unbanked base', scoringState ?
                scoringState.unbankedBasePoints : 0],
            ['Multiplier', scoringState ?
                `x${scoringState.multiplier}` : 'x1'],
            ['Combo actions', scoringState ?
                scoringState.comboActionCount : 0],
            ['Best banked combo', scoringState ?
                scoringState.bestBankedComboPoints : 0],
        ];
        scoringRows.forEach(([label, value], index) => {
            htmlSetup.writeDebugValue(
                `scoring_row_${index}_col_0`,
                label
            );
            htmlSetup.writeDebugValue(
                `scoring_row_${index}_col_1`,
                value
            );
        });

        const rotationState = rotation ? rotation.getState() : null;
        const rotationRows = [
            ['Airborne', rotationState ? rotationState.airborne : ''],
            ['Pending rotations', rotationState ?
                rotationState.pendingRotations : 0],
            ['Accumulated deg', rotationState ?
                rotationState.accumulatedDegrees.toFixed(0) : 0],
            ['Pending points', rotationState ?
                rotationState.pendingBasePoints : 0],
        ];
        rotationRows.forEach(([label, value], index) => {
            htmlSetup.writeDebugValue(`rotation_row_${index}_col_0`, label);
            htmlSetup.writeDebugValue(`rotation_row_${index}_col_1`, value);
        });

        const awardsState = awards ? awards.getState() : null;
        const awardsRows = [
            ['Faces touched', awardsState ? awardsState.facesTouched : 0],
            ['All-six blocks', awardsState ?
                awardsState.completedBlocks.length : 0],
            ['Stable landing', awardsState ? awardsState.stableReported : ''],
        ];
        awardsRows.forEach(([label, value], index) => {
            htmlSetup.writeDebugValue(`awards_row_${index}_col_0`, label);
            htmlSetup.writeDebugValue(`awards_row_${index}_col_1`, value);
        });

        htmlSetup.writeDebugValue('gameState_row_0_col_0', 'gameOver');
        htmlSetup.writeDebugValue('gameState_row_0_col_1', gameState.gameOver);
        htmlSetup.writeDebugValue('gameState_row_1_col_0', 'gameRunning');
        htmlSetup.writeDebugValue('gameState_row_1_col_1', gameState.gameRunning);

        htmlSetup.writeDebugValue('performance_row_0_col_0', gameState.frame);
        htmlSetup.writeDebugValue('performance_row_0_col_1', gameState.gameTime.toFixed(1).toString());
        htmlSetup.writeDebugValue('performance_row_0_col_2', gameState.gameTimeDelta.toFixed(3).toString());

        htmlSetup.writeDebugValue('performance_row_1_col_0', 'FPS (last frame)');
        htmlSetup.writeDebugValue('performance_row_1_col_1', 'FPS (all time)');
        htmlSetup.writeDebugValue('performance_row_1_col_2', 'FPS (max)');
        htmlSetup.writeDebugValue('performance_row_1_col_3', '');

        htmlSetup.writeDebugValue('performance_row_2_col_0', gameState.fps.toFixed(0).toString());
        htmlSetup.writeDebugValue('performance_row_2_col_1', (gameState.frame / gameState.gameTime).toFixed(0).toString());
        htmlSetup.writeDebugValue('performance_row_2_col_2', gameState.fpsMax.toFixed(0).toString());
        htmlSetup.writeDebugValue('performance_row_2_col_3', '');

        for (let i = 0 ; i < 50 ; i++) {

            cssSetup.setBarFpsValue(i, gameState.fpsHistory[i]);

        }
        
    },
}

export {debug};