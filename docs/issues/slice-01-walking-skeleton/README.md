# Slice 01 — Walking skeleton

Open the site, type lines on today's page, reload, and they are still there. Spec: [slices.md §01](../../slices.md#01--walking-skeleton), [SPEC.md](../../SPEC.md).

## Issues

- 01-repo-scaffold
- 02-hlc-and-records (needs 01)
- 03-indexeddb-store (needs 02)
- 04-journal-screen-and-shell (needs 03)
- 05-pwa-shell (needs 01)
- 06-e2e-demo (needs 04, 05)
- 07-deploy-and-verify (HITL, needs 06)

## Depends on slices

None.

## Demo (acceptance test)

1. Open the site. Today's date is the heading.
2. Type 3 lines with Enter between them. Click the second and edit it. Clear the third with Backspace until it is deleted.
3. Reload. Two lines remain, with the edit applied.
4. Go offline (DevTools). Reload. The app loads and the lines are shown.
5. Repeat at 390px width.

Automated by issue 06 (`npm run e2e`). Run on the deployed site by issue 07.
