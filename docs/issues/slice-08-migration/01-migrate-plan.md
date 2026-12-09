# 01 — Migrate, schedule and cancel a task

Type: AFK
**Status:** DONE

## Parent

Slice 08 README. Reference: SPEC §8.5 (Migration, Scheduling).

## What to build

Pure functions that plan the record changes of the three panel actions, as `[before, after]` pairs ready for one undo step:

- **Migrate**: the original becomes `>`; a new `.` block with the same text goes at the end of the target page (top level). Open descendant tasks are copied under it, keeping their nesting among themselves, and their originals become `>` too. Done, cancelled and note descendants stay behind.
- **Schedule**: the block becomes `<` (the date chip is opened by the panel).
- **Cancel**: the block becomes `~`.

Every signifier change sets `stateAt`. Priority and dates in the text are kept.

## Acceptance criteria

- [x] Unit tests: migrate a task with an open child, a done child and an open grandchild under a note; copies keep nesting; originals become `>`.
- [x] Unit tests: schedule and cancel rewrite only the signifier.
- [x] `npm test` passes.

## Blocked by

None - can start immediately.
