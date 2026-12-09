# 07 — E2E demo

Type: AFK
**Status:** TODO

## Parent

Slice 03 README. Reference: slices.md Rules (End to end, Phone width); SPEC §12.

## What to build

The slice 03 demo as one Playwright spec, plus the manual checklist.

- `e2e/slice-03.spec.js` runs demo steps 1–5 from the README on the desktop and 390px projects, using the shared helpers in `e2e/helpers.js` (fixed system date for yesterday's task).
- A slice 03 section in `docs/manual-tests.md` for the deployed site, desktop and phone, including the toast and the `/` popup on a touch keyboard.

## Acceptance criteria

- [ ] `npm run e2e` passes with the new spec on both projects.
- [ ] `docs/manual-tests.md` has a slice 03 section.

## Blocked by

- 01-signifiers-and-glyphs
- 02-task-keys
- 03-autocomplete-and-aliases
- 04-complete-parent-toast
- 05-tasks-screen
- 06-tasks-edit-in-place
