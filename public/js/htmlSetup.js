import { gameState } from './gameState.js';
import { gameConfig } from './gameConfig.js';
import { buildLabel } from './buildInfo.js';

function addDivToBody(divId, divClass) {

    let element = document.createElement('div');
    element.setAttribute('id', divId); 
    element.setAttribute('class', divClass);
    document.body.appendChild(element); 

};

function addDivToDiv(divIdToAddTo, divId, divClass) {

    let targetDiv = document.getElementById(divIdToAddTo);
    let element = document.createElement('div');
    element.setAttribute('id', divId); 
    element.setAttribute('class', divClass);
    targetDiv.appendChild(element);

};

function populatePlayerHud() {

    const playerHud = document.getElementById('playerHud');

    let thrustLabel = document.createElement('p');
    thrustLabel.className = 'hudLabel hudThrustLabel';
    thrustLabel.innerText = 'Thrust';
    playerHud.appendChild(thrustLabel);

    let thrustBarContainer = document.createElement('div');
    thrustBarContainer.setAttribute('id', 'thrustBarContainer');
    thrustBarContainer.className = 'hudMeter hudThrustMeter';
    playerHud.appendChild(thrustBarContainer);

    let thrustBar = document.createElement('div');
    thrustBar.setAttribute('id', 'thrustBar');
    thrustBarContainer.appendChild(thrustBar);

    let scoreLabel = document.createElement('p');
    scoreLabel.className = 'hudLabel hudStatLabel';
    scoreLabel.innerText = 'Score';
    playerHud.appendChild(scoreLabel);

    let score = document.createElement('p');
    score.className = 'hudValue hudStatValue';
    score.setAttribute('id', 'playerScore');
    score.innerText = '0';
    playerHud.appendChild(score);

    let levelLabel = document.createElement('p');
    levelLabel.className = 'hudLabel hudStatLabel';
    levelLabel.innerText = 'Level';
    playerHud.appendChild(levelLabel);

    let level = document.createElement('p');
    level.className = 'hudValue hudStatValue';
    level.setAttribute('id', 'playerLevel');
    level.innerText = gameState.level;
    playerHud.appendChild(level);

    let timeLabel = document.createElement('p');
    timeLabel.className = 'hudLabel hudStatLabel';
    timeLabel.innerText = 'Time left';
    playerHud.appendChild(timeLabel);

    let time = document.createElement('p');
    time.className = 'hudValue hudStatValue';
    time.setAttribute('id', 'timeRemaining');
    time.innerText = '75.0';
    playerHud.appendChild(time);


}

function populateTouchControls() {

    const touchControls = document.getElementById('touchControls');

    const joystick = document.createElement('div');
    joystick.id = 'touchJoystick';
    joystick.className = 'touchJoystick';
    joystick.setAttribute('role', 'application');
    joystick.setAttribute('aria-label', 'Movement joystick');

    const joystickKnob = document.createElement('div');
    joystickKnob.id = 'touchJoystickKnob';
    joystickKnob.className = 'touchJoystickKnob';
    joystick.appendChild(joystickKnob);
    touchControls.appendChild(joystick);

    const thrustButton = document.createElement('button');
    thrustButton.type = 'button';
    thrustButton.id = 'touchThrustButton';
    thrustButton.className = 'touchThrustButton';
    thrustButton.setAttribute('aria-label', 'Hold to thrust');
    thrustButton.innerText = 'THRUST';
    touchControls.appendChild(thrustButton);

}

function populateMessageArea() {

  const messageArea = document.getElementById('messageArea');

  messageArea.setAttribute('hidden', 'true');

  let h1 = document.createElement('h1');
  h1.setAttribute('id', 'messageAreaH1');
  messageArea.appendChild(h1);

  let p = document.createElement('p');
  p.setAttribute('id', 'messageAreaP');
  messageArea.appendChild(p);

}


function populateThrustControls(debugArea) {

    const section = document.createElement('div');
    section.className = 'thrustControls';

    const heading = document.createElement('h2');
    heading.innerText = 'THRUST';
    section.appendChild(heading);

    const controls = [
        {
            key: 'upwardVelocity',
            label: 'Upward velocity',
            min: 2,
            max: 10,
            step: 0.1,
        },
        {
            key: 'usageRate',
            label: 'Usage / sec',
            min: 5,
            max: 90,
            step: 1,
        },
        {
            key: 'regenRate',
            label: 'Regen / sec',
            min: 0,
            max: 50,
            step: 1,
        },
        {
            key: 'cutOff',
            label: 'Cut-off',
            min: 0,
            max: 80,
            step: 1,
        },
    ];

    controls.forEach(function(control) {

        const row = document.createElement('label');
        row.className = 'thrustControl';

        const label = document.createElement('span');
        label.innerText = control.label;
        row.appendChild(label);

        const input = document.createElement('input');
        input.type = 'range';
        input.min = control.min;
        input.max = control.max;
        input.step = control.step;
        input.value = gameConfig.player.thrust[control.key];
        input.id = `thrust-${control.key}`;
        input.setAttribute('data-thrust-key', control.key);
        row.appendChild(input);

        const value = document.createElement('output');
        value.id = `thrust-${control.key}-value`;
        value.innerText = gameConfig.player.thrust[control.key];
        row.appendChild(value);

        input.addEventListener('input', function() {
            const newValue = Number(input.value);
            gameConfig.player.thrust[control.key] = newValue;
            value.innerText = newValue;
        });

        section.appendChild(row);

    });

    debugArea.appendChild(section);

}

function populateDebugArea() {

    const debugArea = document.getElementById('debugHud');
    debugArea.setAttribute('hidden', 'true');

    const title = document.createElement('h1');
    title.innerText = '-[DEBUG]-';
    debugArea.appendChild(title);

    const buildInfo = buildLabel(
        gameConfig.build,
        window.location.hostname
    );
    const buildDetail = document.createElement('p');
    buildDetail.id = 'debugBuildInfo';
    buildDetail.className = 'debugBuildInfo';
    buildDetail.innerText = buildInfo.detailLines.join('\n');
    debugArea.appendChild(buildDetail);

    populateThrustControls(debugArea);

    const headingCollision = ['COLLISION', 'VALUE', ];
    let table = createTable('COLLISION', 'collision', 4, 2, headingCollision);
    debugArea.appendChild(table);

    const eventsTitle = document.createElement('h2');
    eventsTitle.innerText = 'GAMEPLAY EVENTS';
    debugArea.appendChild(eventsTitle);

    const events = document.createElement('pre');
    events.id = 'gameplayEvents';
    events.className = 'gameplayEvents';
    events.innerText = 'No gameplay events yet.';
    debugArea.appendChild(events);

    const headingScoring = ['SCORING', 'VALUE', ];
    table = createTable('SCORING', 'scoring', 5, 2, headingScoring);
    debugArea.appendChild(table);

    const headingRotation = ['ROTATION', 'VALUE', ];
    table = createTable('ROTATION', 'rotation', 4, 2, headingRotation);
    debugArea.appendChild(table);

    const headingAwards = ['AWARDS', 'VALUE', ];
    table = createTable('AWARDS', 'awards', 3, 2, headingAwards);
    debugArea.appendChild(table);

    const headingGameState = ['GAME STATE', 'VALUE', ];
    table = createTable('GAME STATE', 'gameState', 2, 2, headingGameState);
    debugArea.appendChild(table);

    const headingPerformance = ['FRAME', 'TIME (s)', 'DELTA (s)', '',];
    table = createTable('PERFORMANCE', 'performance', 3, 4, headingPerformance);
    debugArea.appendChild(table);

    let fpsGraph = createFpsGraph();
    debugArea.appendChild(fpsGraph);

}

function createTable(title, id, rows, cols, headings) {

    let tableContainer = document.createElement('div');
    tableContainer.setAttribute('id', 'tableContainer');

    let tableTitle = document.createElement('h2');
    tableTitle.innerText = title;
    tableContainer.appendChild(tableTitle);
    
    let table = document.createElement('table');
    table.setAttribute('id', id);
    table.setAttribute('class', 'table');

    let row = document.createElement('tr');
    table.appendChild(row);
    for (let j = 0; j < cols; j++) {
        let heading = document.createElement('th');
        heading.innerText = headings[j];
        row.appendChild(heading);
    }

    for (let i = 0; i < rows; i++) {
        row = document.createElement('tr');
        table.appendChild(row);
        for (let j = 0; j < cols; j++) {
            let data = document.createElement('td');
            data.setAttribute('id', `${id}_row_${i}_col_${j}`);
            row.appendChild(data);
        }
    }
    tableContainer.appendChild(table);
    return tableContainer;
}

function writePlayerArea(state) {

    let h1 = document.getElementById('messageAreaH1');
    let p = document.getElementById('messageAreaP');
    let text = '';
    
    switch (state) {
        case 'preGame':
            h1.innerText = 'Level 1: First Steps';
            text = 'Reach the gold finish block before the timer runs out.<br><br>';
            if (window.matchMedia('(pointer: coarse)').matches) {
                text += '<strong>Joystick</strong> — move<br>';
                text += '<strong>Hold THRUST</strong> — thrust<br><br>';
            } else {
                text += '<strong>WASD / arrow keys</strong> — move<br>';
                text += '<strong>Space</strong> — thrust<br>';
                text += '<strong>F</strong> — debug and thrust settings<br>';
                text += '<strong>R</strong> — restart<br><br>';
            }
            text += 'Green is the start, blue is a checkpoint, pale blue is slippery ';
            text += 'and purple is bouncy. Falling breaks your combo and costs points.<br><br>';
            text += '<strong>Press Enter or tap here to start</strong>';
            break;
        case 'levelComplete': {
            h1.innerText = gameState.levelMode === 'trick' ?
                'Time up!' : 'Level complete!';
            const breakdown = gameState.finalBreakdown || {};
            text = `Time: ${gameState.completionTimeSeconds.toFixed(1)} seconds<br>`;
            text += `Banked score: ${breakdown.bankedScore ?? gameState.score}<br>`;
            text += `Faces touched: ${breakdown.facesTouched ?? 0}`;
            text += ` · All-six blocks: ${breakdown.allSixBlocks ?? 0}<br>`;
            text += `All-six bonus: ${breakdown.allSixFacesBonus ?? 0}<br>`;
            text += `<strong>Final score: ${gameState.score}</strong><br>`;
            if (gameState.newRecords && gameState.newRecords.length) {
                text += `New record: ${gameState.newRecords.join(', ')}!<br>`;
            }
            if (gameState.record) {
                const record = gameState.record;
                text += `Best score: ${record.highestFinalScore ?? '—'}`;
                if (record.fastestGoalTimeSeconds !== undefined) {
                    text += ` · Fastest: ${record.fastestGoalTimeSeconds.toFixed(1)}s`;
                }
                text += ` · Best combo: ${record.bestBankedComboPoints ?? 0}`;
                if (record.oldBuild) {
                    text += ' (OLD BUILD)';
                }
                text += '<br>';
            }
            text += '<br><strong>Press Enter or tap here to play again</strong>';
            break;
        }
        case 'gameOver':
            if (gameState.earlyFinal) {
                h1.innerText = 'Checkpoints missing!';
                text = 'You reached the finish before all checkpoints.<br>';
                text += 'Score not counted.<br><br>';
                text += '<strong>Press Enter or tap here to try again</strong>';
                break;
            }
            h1.innerText = 'Out of time';
            text = `Score: ${gameState.score}<br><br>`;
            text += '<strong>Press Enter or tap here to try again</strong>';
            break;
    }

    p.innerHTML = text;

}

function createFpsGraph() {

    let fpsGraphContainer = document.createElement('div');
    fpsGraphContainer.setAttribute('id','fpsGraphContainer');
    // Hidden for now: the bars do not sit correctly inside their box.
    // Keep the graph code and FPS history so it can be re-examined later.
    fpsGraphContainer.hidden = true;

    let bars = document.createElement('ul');
    bars.setAttribute('id','bars');

    for (let i = 0 ; i < 50 ; i++) {

        let bar = document.createElement('li');

        bar.setAttribute('id', `bar${i}`);
        bar.setAttribute('class', 'bar');

        bar.style.left = (i * 5 + 12.5) + 'px';
        bar.style.margin = 0;
        bar.style.bottom = 5 + 'px';

        bars.appendChild(bar);

    }

    fpsGraphContainer.appendChild(bars);

    let title = document.createElement('div');
    title.innerText = 'Historic FPS';
    fpsGraphContainer.appendChild(title);

    return fpsGraphContainer;

}

let htmlSetup = {

    addHtml: function() {

        addDivToBody('gameArea', 'gameArea');
        addDivToDiv('gameArea', 'playerHud', 'hud');
        addDivToDiv('gameArea', 'debugHud', 'hud');
        addDivToDiv('gameArea', 'messageArea', 'hud');
        addDivToDiv('gameArea', 'touchControls', 'touchControls');
        addDivToDiv('gameArea', 'comboHud', 'comboHud');
        document.getElementById('comboHud').innerHTML =
            '<div class="comboHudBanked">Banked <strong id="comboBanked">0</strong></div>' +
            '<div class="comboHudCombo">Combo <strong id="comboUnbanked">0</strong> ' +
            '<span id="comboMultiplier">x1</span></div>' +
            '<div class="comboExpiry"><div id="comboExpiryBar"></div></div>';
        addDivToDiv('gameArea', 'notifications', 'notifications');
        addDivToDiv('gameArea', 'pendingRotations', 'pendingRotations');
        document.getElementById('pendingRotations').hidden = true;
        addDivToDiv('gameArea', 'respawnMessage', 'respawnMessage');
        document.getElementById('respawnMessage').innerText = 'Respawn';
        document.getElementById('respawnMessage').hidden = true;
        addDivToDiv('gameArea', 'buildBadge', 'buildBadge');
        document.getElementById('buildBadge').innerText = buildLabel(
            gameConfig.build,
            window.location.hostname
        ).badgeText;
        populatePlayerHud();
        populateMessageArea();
        populateDebugArea();
        populateTouchControls();

    },

    writeDebugValue: function(id, value) {

        const element = document.getElementById(id);
        element.innerText = value;

    },

    writeHudValue: function(id, value) {

        const element = document.getElementById(id);
        element.innerText = value;

    },

    populatePlayerArea: function(state) {

        writePlayerArea(state);

    },

};

export {htmlSetup};

