import { levels } from './levels.js';

let cachedLevel = null;
let cachedCubemap = null;

function getEnvironmentMap(level) {

    if (cachedCubemap && cachedLevel === level) {
        return cachedCubemap;
    }

    const name = levels.eMapNameForLevel(level);
    const format = levels.eMapFormatForLevel(level);
    const urls = [
        `../images/environment_map/${name}_ft.${format}`,
        `../images/environment_map/${name}_bk.${format}`,
        `../images/environment_map/${name}_up.${format}`,
        `../images/environment_map/${name}_dn.${format}`,
        `../images/environment_map/${name}_rt.${format}`,
        `../images/environment_map/${name}_lf.${format}`,
    ];

    cachedLevel = level;
    cachedCubemap = THREE.ImageUtils.loadTextureCube(urls);
    cachedCubemap.format = THREE.RGBFormat;
    return cachedCubemap;

}

export {getEnvironmentMap};
