# 03 — Delete a subtree

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §8.3 ("Deleting a block deletes all of its children"), §7.1 (tombstones).

## What to build

When a block is deleted, every descendant is deleted with it: each one is written as a tombstone (`deleteRecord`), not only hidden by tree repair. Today the only delete gesture is Backspace on an empty block; a block that is empty but has children is deleted together with its children. Focus moves to the previous visible block. The "an empty page keeps one empty block" rule from slice 01 still holds.

Collecting the descendants is a pure function in `outline.js` with unit tests.

## Acceptance criteria

- [x] Unit tests for collecting descendants at several depths.
- [x] By hand: deleting a parent removes its children, and they stay gone after a reload. (Verified by e2e, not by hand.)
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-nested-outline
