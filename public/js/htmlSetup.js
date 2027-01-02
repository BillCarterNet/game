import { gameState } from './gameState.js?v=20270102-1722';
import { gameConfig } from './gameConfig.js?v=20270102-1722';
import { buildLabel } from './buildInfo.js?v=20270102-1722';
import { createRecordStore } from './records.js?v=20270102-1722';
import { t } from './strings.js?v=20270102-1722';

const tuningDefaults = JSON.parse(JSON.stringify({
    thrust: gameConfig.player.thrust,
    spawn: gameConfig.player.spawn,
    scoring: gameConfig.scoring,
    awards: gameConfig.awards,
    notifications: gameConfig.notifications,
    respawn: gameConfig.respawn,
    checkpoints: gameConfig.checkpoints,
}));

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

function populateTouchControls() {

    const touchControls = document.getElementById('touchControls');

    const joystick = document.createElement('div');
    joystick.id = 'touchJoystick';
    joystick.className = 'touchJoystick';
    joystick.setAttribute('role', 'application');
    joystick.setAttribute('aria-label', t('controls.movementJoystick'));

    const joystickKnob = document.createElement('div');
    joystickKnob.id = 'touchJoystickKnob';
    joystickKnob.className = 'touchJoystickKnob';
    joystick.appendChild(joystickKnob);
    touchControls.appendChild(joystick);

    const thrustButton = document.createElement('button');
    thrustButton.type = 'button';
    thrustButton.id = 'touchThrustButton';
    thrustButton.className = 'touchThrustButton';
    thrustButton.setAttribute('aria-label', t('controls.holdToThrust'));
    thrustButton.innerText = t('controls.thrustButton');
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

  // Post-level buttons as one vertical stack under the message
  // panel, mimicking the main menu (Bill, 31 Dec 2026): nothing at
  // the bottom left/right and nothing inside the panel. Next (or
  // Next Level / Retry) first, Back last. Positioned under the
  // panel each frame in updateMessageArea; hidden outside the
  // completion/game-over/intro screens (stack everywhere, Bill,
  // 31 Dec 2026).
  const gameArea = document.getElementById('gameArea');
  const postLevelStack = document.createElement('div');
  postLevelStack.setAttribute('id', 'postLevelStack');
  postLevelStack.className = 'postLevelStack';
  postLevelStack.hidden = true;
  gameArea.appendChild(postLevelStack);
  const addStackButton = (id, label, onClick) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.id = id;
      button.className = 'frontendButton postLevelButton';
      button.innerText = label;
      button.hidden = true;
      button.addEventListener('click', function(event) {
          event.stopPropagation();
          onClick();
      });
      postLevelStack.appendChild(button);
  };
  addStackButton('introNextButton', t('controls.next'),
      () => { gameState.introNav = 'next'; });
  addStackButton('completionNextButton', t('controls.next'),
      () => { gameState.completionNav = 'next'; });
  addStackButton('completionNextLevelButton', t('completion.nextLevel'),
      () => { gameState.completionAction = 'nextLevel'; });
  addStackButton('completionReplayButton', t('completion.replay'),
      () => { gameState.completionAction = 'replay'; });
  addStackButton('completionMenuButton', t('completion.mainMenu'),
      () => { gameState.completionAction = 'mainMenu'; });
  addStackButton('gameOverRetryButton', t('gameOverMenu.retry'),
      () => { gameState.frontendAction = {action: 'retry'}; });
  addStackButton('gameOverMenuButton', t('gameOverMenu.mainMenu'),
      () => { gameState.frontendAction = {action: 'mainMenu'}; });
  addStackButton('completionBackButton', t('controls.back'),
      () => { gameState.completionNav = 'back'; });
  addStackButton('introBackButton', t('controls.back'),
      () => { gameState.introNav = 'back'; });

}


function populateThrustControls(debugArea) {

    const section = document.createElement('div');
    section.className = 'thrustControls';

    const heading = document.createElement('h2');
    heading.innerText = 'THRUST';
    section.appendChild(heading);

    const modeButton = document.createElement('button');
    modeButton.type = 'button';
    modeButton.id = 'thrustModeButton';
    const modeLabel = () => 'Thrust mode: ' +
        gameConfig.player.thrust.mode + ' (click to toggle)';
    modeButton.innerText = modeLabel();
    modeButton.addEventListener('click', function() {
        gameConfig.player.thrust.mode =
            gameConfig.player.thrust.mode === 'impulse' ?
                'velocity' : 'impulse';
        modeButton.innerText = modeLabel();
    });
    section.appendChild(modeButton);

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
            key: 'activationCost',
            label: 'Activation cost',
            min: 0,
            max: 100,
            step: 1,
        },
        {
            key: 'airRegenRate',
            label: 'Air regen / sec',
            min: 0,
            max: 50,
            step: 1,
        },
        {
            key: 'contactRegenRate',
            label: 'Contact regen / sec',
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

function populateTuningControls(container) {
    const controls = [
        ['Combo window (s)', () => gameConfig.scoring.comboWindowSeconds, v => gameConfig.scoring.comboWindowSeconds = v, 0.1, 10, 0.1],
        ['Combo finished display (s)', () => gameConfig.notifications.comboFinishedSeconds, v => gameConfig.notifications.comboFinishedSeconds = v, 0, 5, 0.1],
        ['Stable landing (s)', () => gameConfig.awards.stableLandingSeconds, v => { gameConfig.awards.stableLandingSeconds = v; gameConfig.scoring.stableLandingSeconds = v; }, 0, 2, 0.05],
        ['Stable max linear speed', () => gameConfig.awards.stableMaxLinearSpeed, v => gameConfig.awards.stableMaxLinearSpeed = v, 0, 3, 0.1],
        ['Stable max angular speed', () => gameConfig.awards.stableMaxAngularSpeed, v => gameConfig.awards.stableMaxAngularSpeed = v, 0, 3, 0.1],
        ['Fall penalty %', () => gameConfig.scoring.fallPenaltyPercent, v => gameConfig.scoring.fallPenaltyPercent = v, 0, 50, 1],
        ['Fall penalty minimum', () => gameConfig.scoring.fallPenaltyMinimum, v => gameConfig.scoring.fallPenaltyMinimum = v, 0, 5000, 100],
        ['Respawn lockout (s)', () => gameConfig.respawn.lockoutSeconds, v => gameConfig.respawn.lockoutSeconds = v, 0, 3, 0.1],
        ['Spawn drop height (next start)', () => gameConfig.player.spawn.heightOffset, v => gameConfig.player.spawn.heightOffset = v, 0, 10, 0.5],
        ['Spawn drop velocity (next start)', () => gameConfig.player.spawn.downwardVelocity, v => gameConfig.player.spawn.downwardVelocity = v, 0, 20, 0.5],
        ['Impact min impulse', () => gameConfig.awards.impactMinImpulse, v => gameConfig.awards.impactMinImpulse = v, 0, 3000, 50],
        ['Impact points/impulse', () => gameConfig.awards.impactPointsPerImpulse, v => gameConfig.awards.impactPointsPerImpulse = v, 0, 3, 0.1],
        ['Edge landing points', () => gameConfig.awards.edgeLandingPoints, v => gameConfig.awards.edgeLandingPoints = v, 0, 10000, 100],
        ['Checkpoint height/unit (next reset)', () => gameConfig.checkpoints.heightPointsPerUnit, v => gameConfig.checkpoints.heightPointsPerUnit = v, 0, 200, 5],
        ['Overspeed decay/sec', () => gameConfig.player.movement.overspeedDecayPerSecond, v => gameConfig.player.movement.overspeedDecayPerSecond = v, 0, 5, 0.1],
        ['Checkpoint speed/unit (next reset)', () => gameConfig.checkpoints.speedPointsPerUnit, v => gameConfig.checkpoints.speedPointsPerUnit = v, 0, 500, 10],
        ['Time bonus/sec', () => gameConfig.checkpoints.timeBonusPointsPerSecond, v => gameConfig.checkpoints.timeBonusPointsPerSecond = v, 0, 2000, 50],
    ];
    const section = document.createElement('div');
    section.className = 'thrustControls';
    const heading = document.createElement('h2');
    heading.innerText = 'TUNING';
    section.appendChild(heading);
    const note = document.createElement('p');
    note.innerText = 'G pause/resume · H step 1 frame · J step 10 frames (paused only)';
    section.appendChild(note);
    controls.forEach(([label, get, set, min, max, step], index) => {
        const row = document.createElement('label');
        row.className = 'thrustControl';
        const text = document.createElement('span');
        text.innerText = label;
        row.appendChild(text);
        const input = document.createElement('input');
        input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = get();
        input.setAttribute('data-tuning-index', index);
        row.appendChild(input);
        const value = document.createElement('output');
        value.innerText = get();
        row.appendChild(value);
        input.addEventListener('input', function() {
            const newValue = Number(input.value);
            set(newValue);
            value.innerText = newValue;
        });
        section.appendChild(row);
    });
    const resetTuning = document.createElement('button');
    resetTuning.type = 'button';
    resetTuning.innerText = 'Reset tuning to defaults';
    resetTuning.addEventListener('click', function() {
        Object.assign(gameConfig.player.thrust, tuningDefaults.thrust);
        Object.assign(gameConfig.player.spawn, tuningDefaults.spawn);
        Object.assign(gameConfig.scoring, tuningDefaults.scoring);
        Object.assign(gameConfig.awards, tuningDefaults.awards);
        Object.assign(gameConfig.notifications, tuningDefaults.notifications);
        Object.assign(gameConfig.respawn, tuningDefaults.respawn);
        Object.assign(gameConfig.checkpoints, tuningDefaults.checkpoints);
        const modeButton = document.getElementById('thrustModeButton');
        if (modeButton) {
            modeButton.innerText = 'Thrust mode: ' +
                gameConfig.player.thrust.mode + ' (click to toggle)';
        }
        document.querySelectorAll('[data-thrust-key]').forEach((input) => {
            const key = input.getAttribute('data-thrust-key');
            input.value = gameConfig.player.thrust[key];
            const output = document.getElementById(`thrust-${key}-value`);
            if (output) output.innerText = gameConfig.player.thrust[key];
        });
        document.querySelectorAll('[data-tuning-index]').forEach((input) => {
            const control = controls[Number(input.getAttribute('data-tuning-index'))];
            if (!control) return;
            input.value = control[1]();
            const output = input.parentElement.querySelector('output');
            if (output) output.innerText = control[1]();
        });
        resetTuning.innerText = 'Tuning reset to defaults';
    });
    section.appendChild(resetTuning);
    const resetRecords = document.createElement('button');
    resetRecords.type = 'button';
    resetRecords.innerText = 'Reset high scores';
    let armed = false;
    resetRecords.addEventListener('click', function() {
        if (!armed) {
            armed = true;
            resetRecords.innerText = 'Click again to reset high scores';
            setTimeout(() => {
                armed = false;
                resetRecords.innerText = 'Reset high scores';
            }, 3000);
            return;
        }
        const removed = createRecordStore(window.localStorage).clearAll();
        gameState.record = null;
        gameState.newRecords = [];
        gameState.newRecordFields = [];
        armed = false;
        resetRecords.innerText = removed ?
            `High scores reset (${removed})` : 'No high scores found here';
        gameState.recordsVersion = (gameState.recordsVersion || 0) + 1;
    });
    section.appendChild(resetRecords);
    const unlockAll = document.createElement('button');
    unlockAll.type = 'button';
    unlockAll.innerText = 'Unlock all levels';
    unlockAll.addEventListener('click', function() {
        window.dispatchEvent(new window.CustomEvent('block:unlock-all'));
        unlockAll.innerText = 'All levels unlocked';
    });
    section.appendChild(unlockAll);
    const resetProgress = document.createElement('button');
    resetProgress.type = 'button';
    resetProgress.innerText = 'Reset progress';
    let progressArmed = false;
    resetProgress.addEventListener('click', function() {
        if (!progressArmed) {
            progressArmed = true;
            resetProgress.innerText = 'Click again to reset progress';
            setTimeout(() => {
                progressArmed = false;
                resetProgress.innerText = 'Reset progress';
            }, 3000);
            return;
        }
        window.dispatchEvent(new window.CustomEvent('block:reset-progress'));
        progressArmed = false;
        resetProgress.innerText = 'Progress reset';
    });
    section.appendChild(resetProgress);
    const reloadLevel = document.createElement('button');
    reloadLevel.type = 'button';
    reloadLevel.id = 'debugReloadLevel';
    reloadLevel.innerText = 'Unload and reload level';
    reloadLevel.addEventListener('click', function() {
        window.dispatchEvent(new CustomEvent('block:reload-level'));
    });
    section.appendChild(reloadLevel);
    const teleportGoal = document.createElement('button');
    teleportGoal.type = 'button';
    teleportGoal.innerText = 'Teleport to goal';
    teleportGoal.addEventListener('click', function() {
        window.dispatchEvent(new CustomEvent('block:teleport-goal'));
    });
    section.appendChild(teleportGoal);
    const skipCheckpoint = document.createElement('button');
    skipCheckpoint.type = 'button';
    skipCheckpoint.innerText = 'Skip to next checkpoint';
    skipCheckpoint.addEventListener('click', function() {
        window.dispatchEvent(new CustomEvent('block:skip-checkpoint'));
    });
    section.appendChild(skipCheckpoint);
    container.appendChild(section);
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

    const tabs = document.createElement('div');
    tabs.className = 'debugTabs';
    const telemetryTab = document.createElement('button');
    telemetryTab.type = 'button';
    telemetryTab.innerText = 'Telemetry';
    const tuningTab = document.createElement('button');
    tuningTab.type = 'button';
    tuningTab.innerText = 'Tuning';
    tabs.appendChild(telemetryTab);
    tabs.appendChild(tuningTab);
    debugArea.appendChild(tabs);
    const telemetry = document.createElement('div');
    telemetry.id = 'debugTelemetry';
    const tuning = document.createElement('div');
    tuning.id = 'debugTuning';
    tuning.hidden = true;
    debugArea.appendChild(telemetry);
    debugArea.appendChild(tuning);
    function showDebugTab(which) {
        telemetry.hidden = which !== 'telemetry';
        tuning.hidden = which !== 'tuning';
        telemetryTab.classList.toggle('active', which === 'telemetry');
        tuningTab.classList.toggle('active', which === 'tuning');
    }
    telemetryTab.addEventListener('click', () => showDebugTab('telemetry'));
    tuningTab.addEventListener('click', () => showDebugTab('tuning'));
    showDebugTab('telemetry');
    populateThrustControls(tuning);
    populateTuningControls(tuning);

    const headingCollision = ['COLLISION', 'VALUE', ];
    let table = createTable('COLLISION', 'collision', 4, 2, headingCollision);
    telemetry.appendChild(table);

    const eventsTitle = document.createElement('h2');
    eventsTitle.innerText = 'GAMEPLAY EVENTS';
    telemetry.appendChild(eventsTitle);

    const events = document.createElement('pre');
    events.id = 'gameplayEvents';
    events.className = 'gameplayEvents';
    events.innerText = 'No gameplay events yet.';
    telemetry.appendChild(events);

    const headingScoring = ['SCORING', 'VALUE', ];
    table = createTable('SCORING', 'scoring', 5, 2, headingScoring);
    telemetry.appendChild(table);

    const headingRotation = ['ROTATION', 'VALUE', ];
    table = createTable('ROTATION', 'rotation', 4, 2, headingRotation);
    telemetry.appendChild(table);

    const headingAwards = ['AWARDS', 'VALUE', ];
    table = createTable('AWARDS', 'awards', 3, 2, headingAwards);
    telemetry.appendChild(table);

    const headingGameState = ['GAME STATE', 'VALUE', ];
    table = createTable('GAME STATE', 'gameState', 2, 2, headingGameState);
    telemetry.appendChild(table);

    const headingPerformance = ['FRAME', 'TIME (s)', 'DELTA (s)', '',];
    table = createTable('PERFORMANCE', 'performance', 3, 4, headingPerformance);
    telemetry.appendChild(table);

    let fpsGraph = createFpsGraph();
    telemetry.appendChild(fpsGraph);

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

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;',
        "'": '&#39;',
    }[character]));
}

function writePlayerArea(state) {

    let h1 = document.getElementById('messageAreaH1');
    let p = document.getElementById('messageAreaP');
    let text = '';
    document.getElementById('messageArea').classList.remove('titleScreen');
    if (state !== 'levelComplete') {
        for (const id of ['completionBackButton', 'completionNextButton',
            'completionNextLevelButton', 'completionReplayButton',
            'completionMenuButton',
            'gameOverRetryButton', 'gameOverMenuButton']) {
            const button = document.getElementById(id);
            if (button) button.hidden = true;
        }
    }
    if (state !== 'levelIntro') {
        for (const id of ['introBackButton', 'introNextButton']) {
            const button = document.getElementById(id);
            if (button) button.hidden = true;
        }
    }
    
    switch (state) {
        case 'levelComplete': {
            const breakdown = gameState.finalBreakdown || {};
            const stats = breakdown.categoryStats || {};
            const bonus = breakdown.bonus || {};
            const screen = gameState.completionScreen || 1;
            const line = (label, count, score) =>
                '<div class="breakdownRow">' +
                `<span class="breakdownLabel">${label}</span>` +
                `<span class="breakdownCount">${count}</span>` +
                `<span class="breakdownScore">${Math.round(score || 0).toLocaleString('en-GB')}</span>` +
                '</div>';
            const totalLine = (label, score) =>
                '<div class="breakdownRow breakdownTotal">' +
                `<span class="breakdownLabel">${label}</span>` +
                '<span class="breakdownCount"></span>' +
                `<span class="breakdownScore">${Math.round(score || 0).toLocaleString('en-GB')}</span>` +
                '</div>';
            const cat = (name) => stats[name] || {count: 0, bankedPoints: 0};
            if (gameState.simpleCompletion) {
                // One simple screen until high scores unlock
                // (plan Step 2 Pass 2), customised per tutorial
                // (Bill, 1 Jan 2027); each sentence on its own
                // full-width line. The last tutorial also announces.
                const announce = gameState.highScoresJustUnlocked &&
                    screen === 2;
                h1.innerText = announce ?
                    t('completion.highScoresUnlocked') :
                    t('completion.tutorialComplete');
                const levelId = gameState.loadedLevelId ||
                    gameState.selectedLevelId;
                const fmt = (value) =>
                    Math.round(value || 0).toLocaleString('en-GB');
                let message = '';
                try {
                    message = t(`levels.${levelId}.completion`, {
                        distance: (bonus.goalCentreDistance || 0)
                            .toFixed(1),
                        centrePoints: fmt(bonus.goalCentreBonus),
                        degrees: t('completion.degrees', {
                            value: Math.round(
                                bonus.goalRotationDegrees || 0)}),
                        alignmentPoints: fmt(bonus.goalAlignmentBonus),
                        points: fmt(cat('impacts').bankedPoints),
                    });
                } catch (error) {
                    message = '';
                }
                const lines = (message && !message.includes('.completion') ?
                    message.split('|') :
                    [t('completion.tutorialsRemaining')]);
                let checkpointTable = '';
                if (announce) {
                    lines.length = 0;
                    lines.push(...t('completion.highScoresUnlockedBody').split('|'));
                } else if (gameState.checkpointBreakdown &&
                        gameState.checkpointBreakdown.length) {
                    // Tutorial mode checkpoint breakdown (Bill,
                    // 2 Jan 2027): a table, each checkpoint in the
                    // order passed, every contribution in its own
                    // column, reconciling to the +NNN its
                    // notification showed; totals row sums each
                    // column.
                    const totals = {
                        heightPoints: 0, speedPoints: 0,
                        spinPoints: 0, totalPoints: 0,
                    };
                    const rows = gameState.checkpointBreakdown
                        .map((entry) => {
                            for (const key of Object.keys(totals)) {
                                totals[key] += entry[key];
                            }
                            return '<tr>' +
                                `<td>${entry.visitedCount}/` +
                                `${entry.requiredCount}</td>` +
                                `<td>${fmt(entry.heightPoints)}</td>` +
                                `<td>${fmt(entry.speedPoints)}</td>` +
                                `<td>${fmt(entry.spinPoints)}</td>` +
                                `<td>+${fmt(entry.totalPoints)}</td>` +
                                '</tr>';
                        }).join('');
                    checkpointTable =
                        '<table class="checkpointBreakdown">' +
                        '<thead><tr>' +
                        `<th>${t('completion.checkpointColumn')}</th>` +
                        `<th>${t('completion.heightColumn')}</th>` +
                        `<th>${t('completion.speedColumn')}</th>` +
                        `<th>${t('completion.spinColumn')}</th>` +
                        `<th>${t('completion.totalColumn')}</th>` +
                        '</tr></thead><tbody>' + rows +
                        '<tr class="checkpointBreakdownTotal">' +
                        `<td>${t('completion.totalColumn')}</td>` +
                        `<td>${fmt(totals.heightPoints)}</td>` +
                        `<td>${fmt(totals.speedPoints)}</td>` +
                        `<td>${fmt(totals.spinPoints)}</td>` +
                        `<td>+${fmt(totals.totalPoints)}</td>` +
                        '</tr></tbody></table>';
                }
                text = lines.map((sentence) =>
                    '<div class="simpleCompletionLine">' +
                    sentence + '</div>').join('') + checkpointTable;
            } else if (screen === 1) {
                h1.innerText = t('completion.scoreBreakdown');
                text = line(t('completion.rotations'), cat('rotations').count, cat('rotations').bankedPoints);
                text += line(t('completion.faceTouches'), cat('faceTouches').count, cat('faceTouches').bankedPoints);
                text += line(t('completion.edgeLandings'), cat('edgeLandings').count, cat('edgeLandings').bankedPoints);
                text += line(t('completion.impacts'), cat('impacts').count, cat('impacts').bankedPoints);
                if (gameState.levelMode !== 'trick') {
                    text += line(t('completion.checkpoints'), cat('checkpoints').count, cat('checkpoints').bankedPoints);
                }
                text += line(t('completion.fallPenalties'), breakdown.fallCount || 0, -(breakdown.fallPenaltyTotal || 0));
                text += line(t('completion.comboLost'), '', breakdown.lostComboPotentialTotal || 0);
                text += totalLine(t('hud.sessionScore'), breakdown.sessionScore ?? breakdown.bankedScore ?? 0);
            } else if (screen === 2) {
                h1.innerText = t('completion.bonus');
                if (gameState.levelMode !== 'trick') {
                    text = line(t('completion.timeRemaining'), t('completion.seconds', {value: (bonus.timeRemainingSeconds || 0).toFixed(1)}), bonus.timeBonus);
                } else {
                    text = '';
                }
                text += line(t('completion.sixFaceTouches'), bonus.allSixBlocks || 0, bonus.allSixFacesBonus);
                if (gameState.levelMode !== 'trick') {
                    text += line(t('completion.goalCentre'), (bonus.goalCentreDistance || 0).toFixed(1), bonus.goalCentreBonus);
                    text += line(t('completion.goalAlignment'), t('completion.degrees', {value: Math.round(bonus.goalRotationDegrees || 0)}), bonus.goalAlignmentBonus);
                }
                text += totalLine(t('completion.totalBonus'), bonus.totalBonus || 0);
                text += totalLine(t('completion.totalScore'), breakdown.totalScore ?? 0);
            } else {
                h1.innerText = t('completion.totalScore');
                text = line(t('hud.sessionScore'), '', breakdown.sessionScore ?? breakdown.bankedScore ?? 0);
                text += line(t('completion.totalBonus'), '', breakdown.totalBonus || 0);
                text += totalLine(t('completion.totalScore'), breakdown.totalScore ?? 0);
                if (gameState.record) {
                    const record = gameState.record;
                    const beaten = new Set(gameState.newRecordFields || []);
                    const mark = (field) => beaten.has(field) ?
                        ' <span class="newRecord">' + t('records.new') + '</span>' : '';
                    const fmt = (value, suffix = '') => value === undefined || value === null ?
                        t('records.missing') : `${Math.round(value).toLocaleString('en-GB')}${suffix}`;
                    const recordRow = (label, run, best, field) =>
                        '<div class="recordRow">' +
                        `<span>${label}</span><span>${run}</span>` +
                        `<span>${mark(field)}${best}</span></div>`;
                    text += '<br><div class="recordRow recordHeader">' +
                        '<span>' + t('records.record') + '</span><span>' + t('records.thisRun') + '</span><span>' +
                        (record.oldBuild ? '<span class="oldVersion">' + t('records.old') + '</span>' : '') +
                        t('records.best') + '</span></div>';
                    text += recordRow(t('records.totalScore'), fmt(breakdown.totalScore),
                        fmt(record.highestFinalScore), 'highestFinalScore');
                    if (gameState.levelMode !== 'trick') {
                        text += recordRow(t('records.fastestTime'),
                            t('completion.seconds', {value: (breakdown.completionTimeSeconds || 0).toFixed(1)}),
                            record.fastestGoalTimeSeconds === undefined ? t('records.missing') :
                                `${record.fastestGoalTimeSeconds.toFixed(1)}s`,
                            'fastestGoalTimeSeconds');
                    }
                    text += recordRow(t('records.bestCombo'), fmt(breakdown.bestBankedComboPoints),
                        fmt(record.bestBankedComboPoints), 'bestBankedComboPoints');
                    text += recordRow(t('records.highestMultiplier'),
                        t('completion.multiplier', {value: breakdown.highestBankedMultiplier || 0}),
                        t('completion.multiplier', {value: record.highestBankedMultiplier ?? 0}),
                        'highestBankedMultiplier');
                }
            }
            const simple = Boolean(gameState.simpleCompletion);
            // Unlock announcement is its own second screen
            // (Bill, 2 Jan 2027): screen 1 Next only, screen 2
            // final stack with Back.
            const announcePending = simple &&
                gameState.highScoresJustUnlocked && screen === 1;
            const finalScreen = simple ? !announcePending :
                screen === 3;
            const back = document.getElementById('completionBackButton');
            const next = document.getElementById('completionNextButton');
            if (back) back.hidden = announcePending ||
                (simple && !gameState.highScoresJustUnlocked) ||
                (!simple && screen === 1);
            if (next) {
                next.hidden = finalScreen;
                next.innerText = t('controls.next');
            }
            for (const id of ['completionReplayButton',
                    'completionMenuButton']) {
                const button = document.getElementById(id);
                if (button) button.hidden = !finalScreen;
            }
            const nextLevel = document.getElementById(
                'completionNextLevelButton');
            if (nextLevel) {
                nextLevel.hidden = !finalScreen ||
                    !gameState.completionNextLevelId;
            }
            break;
        }
        case 'levelIntro': {
            // Same panel and Back/Next buttons as the post-level
            // screens; the game stays frozen behind it until the last
            // screen is cleared (Next becomes Start).
            const screens = gameState.introScreens || [];
            const index = Math.min(
                gameState.introScreenIndex || 0,
                Math.max(0, screens.length - 1));
            const screen = screens[index] || {heading: '', body: ''};
            h1.innerText = screen.heading;
            // One sentence per line (Bill, 29 Dec 2026): intro
            // screens read better with a carriage return after each
            // sentence, on every level's screens.
            text += '<div class="levelIntroBody">' +
                String(screen.body || '')
                    .split(/(?<=[.!?])\s+/)
                    .filter((sentence) => sentence.trim())
                    .map((sentence) =>
                        '<div class="levelIntroSentence">' +
                        escapeHtml(sentence.trim()) + '</div>')
                    .join('') +
                '</div>';
            if (screen.controls) {
                text += '<div class="levelIntroControls">' +
                    escapeHtml(screen.controls) + '</div>';
            }
            // Lesson id/title/page count at the bottom of the box,
            // spaced clear of the last sentence (Bill, 29 Dec 2026).
            if (screens.length > 1) {
                text += '<div class="levelIntroMeta">' +
                    escapeHtml(gameState.introLevelLabel) + ' · ' +
                    escapeHtml(t('levelIntro.progress', {
                        current: index + 1, total: screens.length,
                    })) + '</div>';
            }
            const back = document.getElementById('introBackButton');
            const next = document.getElementById('introNextButton');
            if (back) {
                back.hidden = false;
                // Label by destination (Bill, 1 Jan 2027): first
                // screen returns to the main menu, later screens
                // go back one intro screen.
                back.innerText = index === 0 ?
                    t('completion.mainMenu') : t('controls.back');
            }
            if (next) {
                next.hidden = false;
                next.innerText = index >= screens.length - 1 ?
                    t('controls.start') : t('controls.next');
            }
            break;
        }
        case 'gameOver':
            if (gameState.earlyFinal) {
                h1.innerText = t('gameOver.checkpointsMissing');
                text = t('gameOver.reachedFinishEarly') + '<br>';
                text += t('gameOver.scoreNotCounted');
                break;
            }
            h1.innerText = t('gameOver.outOfTime');
            text = t('gameOver.sessionScore', {
                score: Math.round(gameState.score).toLocaleString('en-GB'),
            });
            break;
    }

    if (state === 'gameOver') {
        for (const id of ['gameOverRetryButton', 'gameOverMenuButton']) {
            const button = document.getElementById(id);
            if (button) button.hidden = false;
        }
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
        addDivToDiv('gameArea', 'debugHud', 'hud');
        addDivToDiv('gameArea', 'messageArea', 'hud');
        addDivToDiv('gameArea', 'touchControls', 'touchControls');
        addDivToDiv('gameArea', 'comboSide', 'comboSide');
        document.getElementById('comboSide').innerHTML =
            '<div>' + t('hud.combo') + '</div><div class="comboSideTimer"><div id="comboSideTimerBar"></div></div>' +
            '<div id="comboSideScore">0</div>' +
            '<div id="comboSideMultiplier">x1</div>';
        document.getElementById('comboSide').hidden = true;
        addDivToDiv('gameArea', 'rotationSide', 'rotationSide');
        document.getElementById('rotationSide').innerHTML =
            '<div>' + t('hud.rotations') + '</div><div id="rotationSideCount">x0</div>' +
            '<div id="rotationSidePoints">0</div>';
        document.getElementById('rotationSide').hidden = true;
        // Player-centred HUD tracking below the player: thrust meter
        // with time/score underneath, immediately above the trick
        // notifications. Positioned each frame in
        // updateNotificationsAndComboHud; hidden outside play.
        addDivToDiv('gameArea', 'thrustIndicator', 'thrustIndicator');
        const thrustIndicator = document.getElementById('thrustIndicator');
        // No "Thrust" word on the indicator (Bill, 28 Dec 2026): the
        // segmented bar below the player reads clearly enough alone.
        const thrustBarContainer = document.createElement('div');
        thrustBarContainer.setAttribute('id', 'thrustBarContainer');
        const thrustBar = document.createElement('div');
        thrustBar.setAttribute('id', 'thrustBar');
        thrustBarContainer.appendChild(thrustBar);
        thrustIndicator.appendChild(thrustBarContainer);
        // Session score and time under the thrust bar, score at the
        // left end and time at the right end (swapped at Bill's
        // asking, 30 Dec 2026: a red thrust bar above the time was
        // easy to misread as the time). No labels: position and
        // context carry the meaning, like the unlabelled thrust bar.
        // Each element can be switched off per level via hudElements.
        const hudStats = document.createElement('div');
        hudStats.setAttribute('id', 'hudStats');
        hudStats.className = 'hudStats';
        const hudScore = document.createElement('span');
        hudScore.setAttribute('id', 'playerScore');
        hudScore.className = 'hudScore';
        hudScore.setAttribute('aria-label', t('hud.sessionScore'));
        hudScore.innerText = '0';
        hudStats.appendChild(hudScore);
        const hudTime = document.createElement('span');
        hudTime.setAttribute('id', 'timeRemaining');
        hudTime.className = 'hudTime';
        hudTime.setAttribute('aria-label', t('hud.timeLeft'));
        hudTime.innerText = '—';
        hudStats.appendChild(hudTime);
        thrustIndicator.appendChild(hudStats);
        thrustIndicator.hidden = true;
        addDivToDiv('gameArea', 'notifications', 'notifications');
        addDivToDiv('gameArea', 'respawnMessage', 'respawnMessage');
        document.getElementById('respawnMessage').innerText = t('hud.respawn');
        document.getElementById('respawnMessage').hidden = true;
        // Level intro screens reuse the post-level message panel and
        // Back/Next buttons (populateMessageArea); no separate banner.
        // Debug teleport button for automated browser checks on
        // touch viewports (desktop debug is hidden there): only
        // shown when the URL carries ?teleport=1.
        if (new URLSearchParams(window.location.search)
            .get('teleport') === '1') {
            const teleportButton = document.createElement('button');
            teleportButton.type = 'button';
            teleportButton.id = 'teleportGoalButton';
            teleportButton.className = 'teleportGoalButton';
            teleportButton.innerText = 'TELEPORT TO GOAL';
            teleportButton.addEventListener('click', function() {
                window.dispatchEvent(
                    new CustomEvent('block:teleport-goal'));
            });
            document.getElementById('gameArea')
                .appendChild(teleportButton);
            const skipButton = document.createElement('button');
            skipButton.type = 'button';
            skipButton.id = 'skipCheckpointButton';
            skipButton.className = 'skipCheckpointButton';
            skipButton.innerText = 'SKIP TO NEXT CHECKPOINT';
            skipButton.addEventListener('click', function() {
                window.dispatchEvent(
                    new CustomEvent('block:skip-checkpoint'));
            });
            document.getElementById('gameArea')
                .appendChild(skipButton);
            // Visible last-error readout for automated checks: an
            // exception that would otherwise only reach the console
            // (invisible to the browser agent) is shown on screen.
            const errorBox = document.createElement('div');
            errorBox.id = 'debugErrorBox';
            errorBox.className = 'debugErrorBox';
            errorBox.hidden = true;
            document.getElementById('gameArea').appendChild(errorBox);
            const showError = (message) => {
                errorBox.hidden = false;
                errorBox.innerText = `ERROR: ${message}`;
            };
            window.addEventListener('error', (event) => {
                const stack = event.error && event.error.stack ?
                    `\n${event.error.stack.split('\n').slice(0, 4)
                        .join('\n')}` : '';
                showError(`${event.message || 'unknown error'}${stack}`);
            });
            window.addEventListener('unhandledrejection', (event) => {
                const reason = event.reason;
                const stack = reason && reason.stack ?
                    `\n${reason.stack.split('\n').slice(0, 4)
                        .join('\n')}` : '';
                showError(`${reason && reason.message ?
                    reason.message : String(reason)}${stack}`);
            });
        }
        addDivToDiv('gameArea', 'buildBadge', 'buildBadge');
        document.getElementById('buildBadge').innerText = buildLabel(
            gameConfig.build,
            window.location.hostname
        ).badgeText;
        // Level-switch loading cover: reuses the boot loading screen
        // styles (white, spinner, LOADING) without the logo, and without
        // the boot screen's four-second minimum.
        const levelLoading = document.createElement('div');
        levelLoading.id = 'levelLoadingScreen';
        levelLoading.className = 'loadingScreen levelLoadingScreen';
        levelLoading.setAttribute('role', 'status');
        levelLoading.setAttribute('aria-live', 'polite');
        levelLoading.hidden = true;
        levelLoading.innerHTML =
            '<div class="loadingIndicator">' +
            '<div class="loadingSpinner" aria-hidden="true"></div>' +
            '<div class="loadingText">' + t('loading.loading') + '</div></div>';
        document.body.appendChild(levelLoading);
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

