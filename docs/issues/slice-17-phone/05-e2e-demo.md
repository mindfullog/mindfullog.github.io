# 05 — E2E demo

Type: AFK
**Status:** DONE

## Parent

Slice 17 README.

## What to build

A Playwright test at a 390px viewport with touch: capture `. call bank` with the toolbar, indent and outdent with the toolbar, and reload offline to see the block still there. Add the phone and sync steps to `docs/manual-tests.md`.

## Acceptance criteria

- [x] The test passes locally (`npm run e2e`), with the existing suite.
- [x] `docs/manual-tests.md` has a Slice 17 section for demo steps 1–4 on an Android phone.

## Blocked by

- 01-symbol-toolbar
- 02-install-prompt
- 03-persistent-storage
- 04-android-notifications
