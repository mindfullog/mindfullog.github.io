# 07 — Created time in the gutter

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §8.10 ("Blocks show their `createdAt` time (`HH:MM`) in the gutter").

## What to build

Each saved block shows its `createdAt` as local `HH:MM` in a muted gutter to the left of its bullet. The time is not part of the text and is not editable. A block not yet saved shows nothing. At 390px the gutter stays narrow (or shows only on the focused block) so the outline keeps its width.

Formatting the time is a pure helper with a unit test.

## Acceptance criteria

- [x] Unit test for the `HH:MM` formatting in local time.
- [x] By hand: times show on desktop and the layout holds at 390px. (Verified by e2e width assertions, not by eye.)
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
