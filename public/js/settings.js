// Player settings: defaults in one place, storage-injected, tolerant of
// corrupt/missing data. Debug tuning is deliberately not part of this.

const SETTINGS_KEY = 'block.settings.v1';

const defaultSettings = {
    musicVolume: 0.8,
    sfxVolume: 0.8,
    muted: false,
    cameraFollow: true,
};

function clampVolume(value, fallback) {
    return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : fallback;
}

function normaliseSettings(value) {
    const input = value && typeof value === 'object' ? value : {};
    return {
        musicVolume: clampVolume(input.musicVolume, defaultSettings.musicVolume),
        sfxVolume: clampVolume(input.sfxVolume, defaultSettings.sfxVolume),
        muted: typeof input.muted === 'boolean' ? input.muted :
            defaultSettings.muted,
        cameraFollow: typeof input.cameraFollow === 'boolean' ?
            input.cameraFollow : defaultSettings.cameraFollow,
    };
}

function createSettingsStore(storage) {
    let settings = normaliseSettings(null);
    try {
        const raw = storage && storage.getItem(SETTINGS_KEY);
        if (raw) settings = normaliseSettings(JSON.parse(raw));
    } catch (error) {
        settings = normaliseSettings(null);
    }

    function save() {
        try {
            if (storage) storage.setItem(SETTINGS_KEY, JSON.stringify(settings));
        } catch (error) {
            // Never block startup/play on settings storage.
        }
        return {...settings};
    }

    return {
        get: () => ({...settings}),
        update(patch) {
            settings = normaliseSettings({...settings, ...patch});
            return save();
        },
    };
}

export {
    SETTINGS_KEY,
    createSettingsStore,
    defaultSettings,
    normaliseSettings,
};
