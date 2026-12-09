# 06 — Automated demo (Playwright)

Type: AFK
**Status:** TODO

## Parent

Slice 01 README (Demo). Reference: SPEC §12, slices.md Rules.

## What to build

`e2e/slice-01.spec.js` automating the slice 01 demo in both Playwright projects (desktop and 390px):

1. Open the site. The heading shows today's date.
2. Type 3 lines with Enter between them. Click the second and edit it. Clear the third with Backspace until it is deleted.
3. Reload. Exactly two lines remain, with the edit applied.
4. Wait for the service worker to control the page, set the context offline, reload. The app loads and shows the two lines.

Each test uses a fresh browser context (fresh IndexedDB). Also create `docs/manual-tests.md` with a header and the slice 01 section: the deployed-site run of the demo on desktop Chrome, Safari and a phone (issue 07).

## Acceptance criteria

- [ ] `npm run e2e` passes in both projects.
- [ ] `docs/manual-tests.md` exists with the slice 01 checklist.

## Blocked by

- 04-journal-screen-and-shell
- 05-pwa-shell
