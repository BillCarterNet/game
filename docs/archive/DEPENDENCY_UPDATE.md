# Dependency Update – Local Server


> **Archive note:** Historical record of the 15 Dec 2026 dependency update. `npm audit` still needs rerunning locally or in CI; do not treat this as a clean-audit claim.
**Date:** 15 December 2026  
**Branch:** `development`  
**Scope:** Express and the npm lockfile only. No browser game code, Three.js,
Ammo.js or Cloudflare configuration was changed.

## Summary

Express was updated from the old locked 4.17.1 dependency tree to Express
5.3.0. The lockfile was regenerated with npm 10.9.4 and is now lockfile
version 3.

Express remains a local-development dependency only. Cloudflare Pages serves
`public/` directly and does not run `server.js` or `localServer.js`.

## Versions

| Item | Before | After |
| --- | --- | --- |
| Node.js used for the update | — | v24.22.1 |
| npm used for the update | — | 10.9.4 |
| `package.json` Express declaration | `^4.17.1` | `5.3.0` |
| Locked Express | 4.17.1 | 5.3.0 |
| Locked `qs` | 6.7.0 | 6.17.2 |
| Locked `body-parser` | 1.19.0 | 2.4.0 |
| Locked `send` | 0.17.1 | 1.2.1 |
| Locked `serve-static` | 1.14.1 | 2.2.1 |
| Lockfile version | 1 | 3 |

The exact `5.3.0` declaration was used so the selected Express release is
explicit. The regenerated lockfile pins the full transitive dependency tree.

`qs` was not added as a direct dependency. It remains a transitive
dependency of Express and `body-parser`; there is no project code that
imports or configures `qs` directly.

## Why Express 5.3.0 was selected

Express 5.3.0 declares support for Node.js `>=18`. The update environment
uses Node.js v24.22.1, so the runtime requirement is satisfied.

The existing server code uses only a small, compatible subset of Express:

- `express()`
- `app.use(...)`
- `express.static(...)`
- `app.get("/", ...)`
- `response.sendFile(...)`
- `app.listen(...)`

No server code changes were required. Both server files were retained:

- `server.js`, run through `npm start`, listens on `process.env.PORT || 8081`.
- `localServer.js` listens on port 8081.

Express 5 was preferred over the latest Express 4 release because the Node
version supports it, the server code is compatible, and it moves the local
server onto the current major version with a current transitive dependency
tree. In particular, the old locked `qs` 6.7.0 has been replaced by
`qs` 6.17.2.

## Test results

Command:

```sh
npm test
```

Result: **passed**.

```text
tests 5
pass 5
fail 0
```

The existing Node warning about the missing `"type": "module"` package field
still appears during tests. It predates this dependency update and was not
changed because this task was limited to dependency maintenance.

## npm audit results

Command:

```sh
npm audit
```

Result: **audit could not be completed in the update environment**.

npm returned `403 Forbidden` from the audit endpoint:

```text
POST https://registry.npmjs.org/-/npm/v1/security/audits/quick
policy_denied
```

`npm audit --json` was also run and returned the same policy denial. This is
an unresolved verification item, not a clean audit result. No audit findings
were suppressed or ignored, and this document does not claim that the new
dependency tree has zero vulnerabilities.

The audit should be rerun from an environment where the npm audit endpoint
is permitted, for example a local checkout or CI, and any findings recorded
separately if they appear.

What can be confirmed from the regenerated lockfile is that the previously
identified old packages have been replaced, including Express 4.17.1 →
5.3.0 and `qs` 6.7.0 → 6.17.2.

## Local server verification

### `npm start`

`npm start` was run with `PORT=18085` to avoid clashing with the fixed-port
server. The following requests returned HTTP 200:

| Path | Content type |
| --- | --- |
| `/` | `text/html` |
| `/css/game.css` | `text/css` |
| `/js/code.js` | `text/javascript` |
| `/js/lib/three.js` | `text/javascript` |
| `/js/lib/ammo.js` | `text/javascript` |
| `/images/environment_map/arid_ft.png` | `image/png` |
| `/favicon.ico` | `image/vnd.microsoft.icon` |

The root response contained the expected page title, “A Game by Bill
Carter”.

### `localServer.js`

`node localServer.js` was run on its fixed port, 8081. The same seven paths
returned HTTP 200 with the same content types, and the root response
contained the expected page title.

## Files changed

- `package.json` — Express declaration updated to `5.3.0`.
- `package-lock.json` — regenerated as lockfile version 3.
- `docs/archive/DEPENDENCY_UPDATE.md` — this document.

No browser game code was changed.
