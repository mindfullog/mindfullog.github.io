# 03 — Untyped blocks from the last 7 days

Type: AFK
**Status:** DONE

## Parent

Slice 08 README. Reference: SPEC §8.6 (untyped blocks), §8.1 (no inbox).

## What to build

The panel also lists top-level untyped blocks (no signifier, not even `- `) from journal pages of the last 7 days before today. Each has "Task" (becomes `.`, and so joins the open-task list) and "Keep" (rewritten with an explicit `- `, which dismisses it everywhere, synced like any edit). Empty blocks are not listed.

## Acceptance criteria

- [x] An untyped line from 3 days ago is listed; one from 8 days ago is not.
- [x] "Task" turns it into `. line`; it then shows as an open task in the panel.
- [x] "Keep" stores `- line` and it leaves the panel.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 02-open-from-earlier-panel
