# 04 — Drag handle

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §8.3 ("A drag handle moves a block to a new position or a new parent").

## What to build

Each block has a drag handle (its bullet, or a handle shown on hover / always at phone width). Dragging a block, with its subtree, onto another block drops it either before or after that block as a sibling, or as its first child (drop zone by horizontal offset, as in Logseq). A drop indicator shows where it will land. A block cannot be dropped inside its own subtree. The move is one `editRecord` of `parentId` and `order`.

Use pointer events (works with mouse and touch) rather than HTML5 drag-and-drop, which does not work on iOS. Turning a drop target and position into `{ parentId, order }`, and rejecting drops into the own subtree, is a pure function in `outline.js` with unit tests.

## Acceptance criteria

- [x] Unit tests for drop before, after, as child, and into own subtree (rejected).
- [x] By hand: drag a block under another parent on desktop and at 390px; the result survives a reload. (Verified by e2e with mouse and emulated touch, not by hand or on iOS.)
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-nested-outline
