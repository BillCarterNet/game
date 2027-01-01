// Single-entry environment cubemap cache. The cache owns the texture:
// switching environment or unloading a level disposes the previous cubemap
// so repeated level loads cannot grow GPU memory without bound. Materials
// that referenced the old cubemap must be pointed at the new one by the
// caller (see newPlayer.setEnvironmentForLevel) before rendering again.

import { levels } from './levels.js?v=20270101-1931';
import { resolveFaceUrl } from './skybox.js?v=20270101-1931';

function environmentKey(level) {
    const name = levels.eMapNameForLevel(level);
    const format = levels.eMapFormatForLevel(level);
    return name && format ? `${name}.${format}` : null;
}

function createEnvironmentMapCache(dependencies = {}) {
    const three = () => dependencies.THREE || globalThis.THREE;
    let cachedKey = null;
    let cachedCubemap = null;
    let loadPromise = Promise.resolve();

    function dispose() {
        if (cachedCubemap && typeof cachedCubemap.dispose === 'function') {
            cachedCubemap.dispose();
        }
        cachedKey = null;
        cachedCubemap = null;
        loadPromise = Promise.resolve();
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
        const faces = ['ft', 'bk', 'up', 'dn', 'rt', 'lf'];
        if (three().CubeTextureLoader) {
            // Placeholder cubemap so materials can bind immediately.
            // It must carry renderable images: a frame rendered while
            // the faces are still loading otherwise throws inside
            // Three.js reading image.width of undefined, which killed
            // the frame loop and left a dead menu (28 Dec 2026).
            cachedCubemap = three().CubeTexture ?
                new (three().CubeTexture)() :
                {images: [], dispose() {}};
            if (typeof document !== 'undefined' &&
                document.createElement) {
                const placeholder = document.createElement('canvas');
                placeholder.width = 2;
                placeholder.height = 2;
                const context = placeholder.getContext &&
                    placeholder.getContext('2d');
                if (context) {
                    context.fillStyle = '#808080';
                    context.fillRect(0, 0, 2, 2);
                }
                cachedCubemap.images = [
                    placeholder, placeholder, placeholder,
                    placeholder, placeholder, placeholder,
                ];
                cachedCubemap.needsUpdate = true;
            }
            const target = cachedCubemap;
            loadPromise = (async () => {
                try {
                    const urls = await Promise.all(faces.map(
                        (face) => resolveFaceUrl(name, face, format)));
                    await new Promise((resolve) => {
                        new (three().CubeTextureLoader)().load(
                            urls,
                            (loaded) => {
                                // Copy only once every face exists.
                                // Copying the loader's array early
                                // shares a sparse array (length 6,
                                // undefined holes as faces arrive out
                                // of order); rendering it throws in
                                // setTextureCube/resizeImage reading
                                // image.width (28 Dec 2026 dead menu).
                                // Skip if a newer level replaced the
                                // cached cubemap meanwhile.
                                if (cachedCubemap === target &&
                                    loaded !== target) {
                                    target.images = loaded.images;
                                    target.needsUpdate = true;
                                }
                                resolve(true);
                            },
                            undefined,
                            () => resolve(false)
                        );
                    });
                    return true;
                } catch {
                    return false;
                }
            })();
        } else {
            const urls = faces.map(
                (face) => `../images/environment_map/${name}_${face}.${format}`);
            cachedCubemap = three().ImageUtils.loadTextureCube(urls);
            loadPromise = Promise.resolve(true);
        }
        cachedCubemap.format = three().RGBFormat;
        cachedKey = key;
        return cachedCubemap;
    }

    return {
        get,
        dispose,
        getLoadedKey: () => cachedKey,
        isLoaded: () => cachedCubemap !== null,
        whenReady: () => loadPromise,
    };
}

const environmentMapCache = createEnvironmentMapCache();

function getEnvironmentMap(level) {
    return environmentMapCache.get(level);
}

function disposeEnvironmentMap() {
    environmentMapCache.dispose();
}

function whenEnvironmentReady() {
    return environmentMapCache.whenReady();
}

export {
    createEnvironmentMapCache,
    disposeEnvironmentMap,
    environmentMapCache,
    getEnvironmentMap,
    whenEnvironmentReady,
};
