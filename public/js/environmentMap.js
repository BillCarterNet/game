// Single-entry environment cubemap cache. The cache owns the texture:
// switching environment or unloading a level disposes the previous cubemap
// so repeated level loads cannot grow GPU memory without bound. Materials
// that referenced the old cubemap must be pointed at the new one by the
// caller (see newPlayer.setEnvironmentForLevel) before rendering again.

import { levels } from './levels.js';

function environmentKey(level) {
    const name = levels.eMapNameForLevel(level);
    const format = levels.eMapFormatForLevel(level);
    return name && format ? `${name}.${format}` : null;
}

function createEnvironmentMapCache(dependencies = {}) {
    const three = () => dependencies.THREE || globalThis.THREE;
    let cachedKey = null;
    let cachedCubemap = null;

    function dispose() {
        if (cachedCubemap && typeof cachedCubemap.dispose === 'function') {
            cachedCubemap.dispose();
        }
        cachedKey = null;
        cachedCubemap = null;
    }

    function get(level) {
        const key = environmentKey(level);
        if (!key) {
            throw new Error(`No environment map for level: ${level && level.id || level}`);
        }
        if (cachedCubemap && cachedKey === key) {
            return cachedCubemap;
        }
        dispose();
        const [name, format] = key.split('.');
        const urls = [
            `../images/environment_map/${name}_ft.${format}`,
            `../images/environment_map/${name}_bk.${format}`,
            `../images/environment_map/${name}_up.${format}`,
            `../images/environment_map/${name}_dn.${format}`,
            `../images/environment_map/${name}_rt.${format}`,
            `../images/environment_map/${name}_lf.${format}`,
        ];
        cachedCubemap = three().ImageUtils.loadTextureCube(urls);
        cachedCubemap.format = three().RGBFormat;
        cachedKey = key;
        return cachedCubemap;
    }

    return {
        get,
        dispose,
        getLoadedKey: () => cachedKey,
        isLoaded: () => cachedCubemap !== null,
    };
}

const environmentMapCache = createEnvironmentMapCache();

function getEnvironmentMap(level) {
    return environmentMapCache.get(level);
}

function disposeEnvironmentMap() {
    environmentMapCache.dispose();
}

export {
    createEnvironmentMapCache,
    disposeEnvironmentMap,
    environmentMapCache,
    getEnvironmentMap,
};
