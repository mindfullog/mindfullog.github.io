# 01 — Review overlay

Type: AFK
**Status:** DONE

## Parent

Slice 16 README.

## What to build

`/review week` and `/review month` in the Cmd-K palette open an overlay for the current ISO week or calendar month with: tasks completed, journal days that have blocks, habit completion and best/current streaks, the top 10 `#tags`, `@contexts` and `+projects`, pages created, and blocks migrated. No text synthesis. Escape or a close button dismisses it.

## Acceptance criteria

- [x] A signifier changed by typing sets `stateAt`, as other signifier changes do.
- [x] A pure `reviewStats(records, { from, to, today })` gives every count above.
- [x] The palette offers "Review week" / "Review month" for `/review week|month`; choosing it opens the overlay.
- [x] Unit tests; `npm test` passes.

## Blocked by

None - can start immediately.
