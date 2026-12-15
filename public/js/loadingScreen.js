const FALLBACK_MINIMUM_DISPLAY_MS = 4000;
const FADE_MS = 200;

function loadingState() {

    if (!window.blockLoadingScreen) {
        let resolveMinimum;
        const minimumElapsed = new Promise((resolve) => {
            resolveMinimum = resolve;
        });

        window.blockLoadingScreen = {
            shownAt: performance.now(),
            minimumDisplayMs: FALLBACK_MINIMUM_DISPLAY_MS,
            minimumElapsed,
            ready: false,
            failed: false
        };

        window.setTimeout(resolveMinimum, FALLBACK_MINIMUM_DISPLAY_MS);
    }

    return window.blockLoadingScreen;

}

function delay(milliseconds) {

    return new Promise((resolve) => window.setTimeout(resolve, milliseconds));

}

// Hide the splash only after both independent conditions have been met:
// the caller's initialisation promise has resolved, and the minimum-display
// timer started by index.html has elapsed. Promise.all also means an
// initialisation failure rejects immediately rather than waiting for the
// splash timer.
export async function hideLoadingScreenWhenReady(initialisationPromise) {

    const state = loadingState();
    const screen = document.getElementById('loadingScreen');

    await Promise.all([
        initialisationPromise,
        state.minimumElapsed
    ]);

    state.ready = true;

    if (!screen) {
        return;
    }

    screen.classList.add('is-hidden');
    await delay(FADE_MS);
    screen.hidden = true;

}

export function showLoadingError(error) {

    const state = loadingState();

    if (error) {
        console.error(error);
    }

    if (typeof state.showError === 'function') {
        state.showError(
            'Something went wrong while starting the game. ' +
            'Please reload the page and try again.'
        );
        return;
    }

    const screen = document.getElementById('loadingScreen');
    const indicator = document.getElementById('loadingIndicator');
    const errorArea = document.getElementById('loadingError');

    state.failed = true;

    if (screen) {
        screen.hidden = false;
        screen.classList.remove('is-hidden');
    }
    if (indicator) {
        indicator.hidden = true;
    }
    if (errorArea) {
        errorArea.hidden = false;
    }

}
