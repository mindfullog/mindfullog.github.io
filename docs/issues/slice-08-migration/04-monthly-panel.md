# 04 — Monthly goals panel on the month page

Type: AFK
**Status:** DONE

## Parent

Slice 08 README. Reference: SPEC §8.6 (Monthly goals).

## What to build

The page of the current month (`YYYY-MM`) shows the same panel for the open goals (`.`) on last month's page. Migrate copies a goal to the end of the current month page; Schedule and Cancel work as on today's page. Untyped blocks are not part of the monthly panel. Future-log blocks dated in the new month already show under "Scheduled here".

## Acceptance criteria

- [x] With today in 2027-01, the page `2027-01` lists the open goals of `2026-12`; other month pages show no panel.
- [x] Migrating a goal adds it to `2027-01` and marks the original `›`.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 02-open-from-earlier-panel
