# 05 — PWA shell

Type: AFK
**Status:** DONE

## Parent

Slice 01 README. Reference: SPEC §10.

## What to build

- `manifest.webmanifest`: name and short name Mindful Log, `start_url: "./"`, `scope: "./"`, `display: "standalone"`, theme and background colours from the Tailwind tokens, icons 192 and 512 (simple generated PNGs in `icons/`, plus a maskable one).
- `sw.js` at the repo root (a service worker's scope is its own directory):
  - Cache name includes an app version string (`const VERSION = '...'`); a test fails if the precache list misses any file the app loads (`index.html`, `src/*.js`, `vendor/*`, manifest, icons).
  - Install precaches the shell with `cache: 'reload'`. Fetch: cache-first for precached same-origin files, `index.html` for navigations, nothing else intercepted.
  - No automatic `skipWaiting`. On `message` `'skipWaiting'` it calls `skipWaiting()`.
  - Activate deletes old caches.
- `src/main.js` registers `sw.js`. When a new worker is waiting, show a small banner "New version available" with a Reload button; Reload posts `'skipWaiting'` and reloads on `controllerchange`.
- All URLs relative, so the app also works under a path.

## Acceptance criteria

- [x] With the server stopped (or offline in DevTools), a reload shows the app.
- [x] Changing `VERSION` and reloading shows the banner; Reload switches to the new version.
- [x] `npm test` includes the precache-list check.
- [x] DevTools Application > Manifest shows no errors.

## Blocked by

- 01-repo-scaffold
