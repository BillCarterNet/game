// Repeatable skybox load/unload. Nothing is built at import time: the
// selected level's skybox is created by loadForLevel() and fully disposed
// by unload(), so switching levels (or reloading the same level) does not
// leak geometries, materials or textures.

import { levels } from './levels.js?v=20270101-1102';

// Material slots are BoxGeometry [px, nx, py, ny, pz, nz], so the
// face names map ft=px, bk=nx, up=py, dn=ny, rt=pz, lf=nz — the
// convention the arid/space/wood packs were authored in. The acid
// faces were originally converted in standard cubemap naming and
// seamed as a mirrored cube (Bill spotted the mismatch 29 Dec
// 2026); they were regenerated from the equirect panorama for
// these slot directions. New skyboxes must follow this mapping.
const skyboxFaces = ['ft', 'bk', 'up', 'dn', 'rt', 'lf'];

// Face URL, resolving base64-stored faces (format 'b64', file
// <name>_<face>.jpg.b64) to a data URL.
async function resolveFaceUrl(name, face, format) {
    if (format !== 'b64') {
        return `../images/environment_map/${name}_${face}.${format}`;
    }
    const response = await fetch(
        `../images/environment_map/${name}_${face}.jpg.b64`);
    const text = await response.text();
    return `data:image/jpeg;base64,${text.trim()}`;
}

function disposeResources(object) {
    const seenGeometries = new Set();
    const seenMaterials = new Set();
    const seenTextures = new Set();
    const visit = (node) => {
        if (!node) return;
        if (node.geometry && !seenGeometries.has(node.geometry)) {
            seenGeometries.add(node.geometry);
            if (typeof node.geometry.dispose === 'function') {
                node.geometry.dispose();
            }
        }
        const materials = Array.isArray(node.material) ? node.material :
            (node.material && Array.isArray(node.material.materials) ?
                node.material.materials : [node.material]);
        for (const material of materials) {
            if (!material || seenMaterials.has(material)) continue;
            seenMaterials.add(material);
            if (material.map && !seenTextures.has(material.map)) {
                seenTextures.add(material.map);
                if (typeof material.map.dispose === 'function') {
                    material.map.dispose();
                }
            }
            if (typeof material.dispose === 'function') {
                material.dispose();
            }
        }
        for (const child of node.children || []) {
            visit(child);
        }
    };
    visit(object);
}

function createSkybox(dependencies = {}) {
    const three = () => dependencies.THREE || globalThis.THREE;
    let mesh = null;
    let loadedLevelId = null;
    let loadedEnvironment = null;
    let loadPromise = Promise.resolve();

    function materialsForLevel(level) {
        const name = levels.eMapNameForLevel(level);
        const format = levels.eMapFormatForLevel(level);
        if (!name || !format) {
            throw new Error(
                `No skybox environment for level: ${level && level.id || level}`);
        }
        const loads = [];
        const materials = skyboxFaces.map((face) => {
            let texture = null;
            let materialRef = null;
            loads.push((async () => {
                try {
                    const url = await resolveFaceUrl(name, face, format);
                    await new Promise((resolve) => {
                        texture = new (three().TextureLoader)().load(
                            url,
                            () => {
                                // Bind the map only once the image
                                // exists: a frame rendered with an
                                // imageless texture bound throws inside
                                // Three.js reading image.width, which
                                // killed the frame loop and left a dead
                                // menu on level change (28 Dec 2026).
                                if (materialRef) {
                                    materialRef.map = texture;
                                    // Map was null at first render;
                                    // force the shader to rebuild.
                                    materialRef.needsUpdate = true;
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
            })());
            materialRef = new (three().MeshBasicMaterial)({
                map: texture,
                side: three().DoubleSide,
            });
            return materialRef;
        });
        // Resolves when every face has loaded (or failed, so a missing
        // texture cannot hang a level switch forever).
        loadPromise = Promise.all(loads);
        return materials;
    }

    function unload(scene) {
        if (!mesh) {
            loadedLevelId = null;
            loadedEnvironment = null;
            return false;
        }
        if (scene && typeof scene.remove === 'function') {
            scene.remove(mesh);
        } else if (mesh.parent && typeof mesh.parent.remove === 'function') {
            mesh.parent.remove(mesh);
        }
        disposeResources(mesh);
        mesh = null;
        loadedLevelId = null;
        loadedEnvironment = null;
        return true;
    }

    function loadForLevel(level, scene) {
        unload(scene);
        const THREE = three();
        const geometry = new THREE.CubeGeometry(10000, 10000, 10000);
        const materials = materialsForLevel(level);
        const material = THREE.MeshFaceMaterial ?
            new THREE.MeshFaceMaterial(materials) : materials;
        mesh = new THREE.Mesh(geometry, material);
        loadedLevelId = level && level.id ? level.id : null;
        loadedEnvironment = levels.eMapNameForLevel(level);
        if (scene && typeof scene.add === 'function') {
            scene.add(mesh);
        }
        return mesh;
    }

    return {
        loadForLevel,
        unload,
        // Backwards-compatible names.
        addToScene: function(scene) {
            if (mesh && scene) scene.add(mesh);
        },
        removeFromScene: function(scene) {
            unload(scene);
        },
        setTexturesForLevel: function(level, scene) {
            return loadForLevel(level, scene);
        },
        getMesh: () => mesh,
        getLoadedLevelId: () => loadedLevelId,
        getLoadedEnvironment: () => loadedEnvironment,
        whenReady: () => loadPromise,
        isLoaded: () => mesh !== null,
    };
}

const skybox = createSkybox();

export {createSkybox, disposeResources, resolveFaceUrl, skybox};
