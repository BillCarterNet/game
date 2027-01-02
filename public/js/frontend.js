// Front-end screens (title, main menu, level select, achievements,
// options) rendered as DOM over the game. Rendering happens on state
// change only, never per frame. All player-facing text comes from
// strings.js; actions are reported to code.js, which owns transitions.

import { t } from './strings.js?v=20270102-1727';

let root = null;
let onAction = null;

function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (character) => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[character]));
}

function ensureRoot() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'frontendScreen';
    root.className = 'frontendScreen';
    root.hidden = true;
    root.addEventListener('click', function(event) {
        const button = event.target.closest('[data-frontend-action]');
        if (button && !button.disabled && onAction) {
            event.stopPropagation();
            onAction(button.dataset.frontendAction, button.dataset);
        }
    });
    document.getElementById('gameArea').appendChild(root);
    return root;
}

function button(action, label, options = {}) {
    const classes = ['frontendButton'];
    if (options.focused) classes.push('is-focused');
    if (options.secondary) classes.push('is-secondary');
    const data = options.levelId ? ` data-level-id="${escapeHtml(options.levelId)}"` : '';
    const disabled = options.disabled ? ' disabled aria-disabled="true"' : '';
    return `<button type="button" class="${classes.join(' ')}" ` +
        `data-frontend-action="${action}"${data}${disabled}>` +
        `${escapeHtml(label)}</button>`;
}

function titleHtml(context) {
    // Very minimal (Bill, 29 Dec 2026): BLOCK and the start prompt
    // only, no controls text on this screen.
    return '<div class="frontendPanel frontendTitle">' +
        `<h1 class="frontendLogo">${escapeHtml(t('title.logo'))}</h1>` +
        `<div class="titleStart">${escapeHtml(context.coarse ?
            t('title.mobileStart') : t('title.desktopStart'))}</div>` +
        '</div>';
}

function mainMenuHtml(context) {
    const actions = [
        ['play', t('menu.play', {level: context.selectedLevel.id})],
        ['levelSelect', t('menu.levelSelect')],
        ['achievements', t('menu.achievements')],
        ['options', t('menu.options')],
    ];
    return '<div class="frontendPanel">' +
        `<h1 class="frontendLogo is-small">${escapeHtml(t('title.logo'))}</h1>` +
        '<nav class="frontendMenu">' +
        actions.map(([action, label], index) => button(action, label, {
            focused: index === context.focusIndex,
        })).join('') +
        '</nav>' +
        `<div class="frontendSelected">${escapeHtml(t('menu.selectedLevel', {
            level: context.selectedLevel.id,
            name: context.selectedLevel.name,
        }))}</div></div>`;
}

function levelSelectHtml(context) {
    const groups = context.groups.map((group) => {
        const entries = group.levels.length ? group.levels.map((entry) => {
            const status = entry.completed ? t('levelSelect.completed') :
                entry.unlocked ? t('levelSelect.available') :
                t('levelSelect.locked');
            const record = entry.record &&
                Number.isFinite(entry.record.highestFinalScore) ?
                t('levelSelect.highScore', {
                    score: Math.round(entry.record.highestFinalScore)
                        .toLocaleString('en-GB'),
                }) : t('levelSelect.noRecord');
            const bestTime = entry.record &&
                Number.isFinite(entry.record.fastestGoalTimeSeconds) ?
                ' · ' + t('levelSelect.bestTime', {
                    seconds: entry.record.fastestGoalTimeSeconds.toFixed(1),
                }) : '';
            const requirement = !entry.unlocked && entry.requirement ?
                '<div class="frontendLevelMeta">' + escapeHtml(
                    entry.requirement.kind === 'completeLevel' ?
                        t('levelSelect.requirementCompleteLevel',
                            {level: entry.requirement.levelId}) :
                        t('levelSelect.requirementCompleteAll' +
                            entry.requirement.category[0].toUpperCase() +
                            entry.requirement.category.slice(1) +
                            (entry.requirement.category === 'tutorial' ?
                                's' : ''))) + '</div>' : '';
            return '<div class="frontendLevelEntry">' +
                `<div class="frontendLevelName">${escapeHtml(entry.level.id)} — ` +
                `${escapeHtml(entry.level.name)}</div>` +
                `<div class="frontendLevelMeta">${escapeHtml(status)} · ` +
                `${escapeHtml(record + bestTime)}</div>` +
                `<div class="frontendLevelMeta">${escapeHtml(
                    t(entry.level.descriptionKey))}</div>` +
                requirement +
                button('selectLevel', t('levelSelect.select'), {
                    levelId: entry.level.id,
                    disabled: !entry.unlocked,
                    secondary: true,
                }) + '</div>';
        }).join('') :
            `<div class="frontendEmpty">${escapeHtml(
                t('levelSelect.noLevelsYet'))}</div>`;
        return `<section class="frontendGroup"><h2>${escapeHtml(
            t(`levelSelect.${group.id}`))}</h2>${entries}</section>`;
    }).join('');
    return '<div class="frontendPanel is-wide">' +
        `<h1 class="frontendHeading">${escapeHtml(t('levelSelect.title'))}</h1>` +
        `<div class="frontendScroll">${groups}</div>` +
        button('back', t('menu.back'), {secondary: true}) + '</div>';
}

function achievementsHtml(context) {
    const entries = context.achievements.map((achievement) => {
        const status = achievement.unlocked ?
            t('achievements.unlocked') : t('achievements.locked');
        const progress = achievement.progress ?
            ' · ' + t('achievements.progress', achievement.progress) : '';
        return '<div class="frontendLevelEntry">' +
            `<div class="frontendLevelName">${escapeHtml(
                t(achievement.nameKey))}</div>` +
            `<div class="frontendLevelMeta">${escapeHtml(
                t(achievement.descriptionKey))}</div>` +
            `<div class="frontendLevelMeta">${escapeHtml(status + progress)}</div>` +
            '</div>';
    }).join('');
    return '<div class="frontendPanel is-wide">' +
        `<h1 class="frontendHeading">${escapeHtml(t('achievements.title'))}</h1>` +
        `<div class="frontendScroll">${entries}</div>` +
        button('back', t('menu.back'), {secondary: true}) + '</div>';
}

function optionsHtml(context) {
    // No camera/thrust toggles (Bill, 1 Jan 2027): camera always
    // follows, impulse thrust is staying. Speed preservation
    // toggle added for mobile playtesting (Bill, 2 Jan 2027);
    // it may stay player-facing.
    return '<div class="frontendPanel">' +
        `<h1 class="frontendHeading">${escapeHtml(t('options.title'))}</h1>` +
        `<div class="frontendSelected">${escapeHtml(
            t('options.audioLater'))}</div>` +
        `<div class="frontendGroupHeading">${escapeHtml(
            t('options.gameplay'))}</div>` +
        '<nav class="frontendMenu">' +
        button('toggleSpeedPreservation',
            t('options.speedPreservation') + ': ' +
            t(context.speedPreservation ?
                'options.on' : 'options.off')) +
        '</nav>' +
        `<div class="frontendGroupHeading">${escapeHtml(
            t('options.testing'))}</div>` +
        '<nav class="frontendMenu">' +
        button('unlockAll', context.allUnlocked ?
            t('options.allUnlocked') : t('options.unlockAll'),
            {disabled: context.allUnlocked}) +
        button('resetProgress', context.confirmResetProgress ?
            t('options.resetProgressConfirm') :
            t('options.resetProgress')) +
        '</nav>' +
        `<div class="titleControls">${escapeHtml(context.coarse ?
            t('options.mobileControls') : t('options.desktopControls'))}</div>` +
        button('back', t('menu.back'), {secondary: true}) + '</div>';
}

let frontend = {
    setup: function(actionHandler) {
        onAction = actionHandler;
        ensureRoot();
    },

    render: function(screen, context) {
        const element = ensureRoot();
        const html = screen === 'title' ? titleHtml(context) :
            screen === 'mainMenu' ? mainMenuHtml(context) :
            screen === 'levelSelect' ? levelSelectHtml(context) :
            screen === 'achievements' ? achievementsHtml(context) :
            screen === 'options' ? optionsHtml(context) : null;
        element.hidden = html === null;
        element.classList.toggle('is-title', screen === 'title');
        if (html !== null) {
            element.innerHTML = html;
        }
    },

    hide: function() {
        if (root) root.hidden = true;
    },
};

export {frontend};
