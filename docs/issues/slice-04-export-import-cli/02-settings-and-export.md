# 02 — Settings screen and export download

Type: AFK
**Status:** DONE

## Parent

Slice 04 README. Reference: SPEC §9.1.

## What to build

A Settings screen (`#/settings`, enabled nav item) with a Data section. "Export" builds the tree from all records, zips it with fflate (vendored), and downloads `mindfullog-export-<YYYY-MM-DD-HHMM>.zip` with no wrapping folder.

## Acceptance criteria

- [x] Settings is reachable from the nav on desktop and at 390px (e2e desktop and phone projects).
- [x] Export downloads a zip whose entries are `manifest.json` and the page files.
- [x] fflate and new modules are in the service worker precache.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-export-tree
