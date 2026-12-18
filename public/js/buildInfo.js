// Build identification for tracking what is on screen against GitHub.
//
// This is not a release version. The preserved pre-AI release is
// v0.1-pre-ai; until Bill makes another release, development builds use
// 0.1.0+dev.<date>.<time>.<step> so the screen does not imply a release
// that does not exist. Update gameConfig.build for each meaningful push.

function environmentForHostname(hostname) {
    const host = (hostname || '').toLowerCase();
    if (host === 'development.block-8mx.pages.dev' ||
        host.startsWith('development.')) {
        return {name: 'development', shortName: 'DEV'};
    }
    if (host === 'block-8mx.pages.dev') {
        return {name: 'production', shortName: 'PROD'};
    }
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1') {
        return {name: 'local', shortName: 'LOCAL'};
    }
    if (host.endsWith('.pages.dev')) {
        return {name: 'preview', shortName: 'PREVIEW'};
    }
    return {name: host || 'unknown', shortName: 'BUILD'};
}

function buildLabel(build, hostname) {
    const environment = environmentForHostname(hostname);
    return {
        environment,
        badgeText: `${environment.shortName} · ${build.dateLabel} ` +
            `${build.timeLabel} · ${build.stepLabel}`,
        buildId: `${build.baseVersion}+dev.${build.dateCompact}.` +
            `${build.timeCompact}.${build.stepCompact}`,
        detailLines: [
            `Block build ${build.baseVersion}+dev.${build.dateCompact}.` +
                `${build.timeCompact}.${build.stepCompact}`,
            `Environment: ${environment.name}`,
            `Base release: ${build.baseRelease}`,
        ],
    };
}

export {buildLabel, environmentForHostname};
