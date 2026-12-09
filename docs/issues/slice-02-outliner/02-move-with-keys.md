# 02 — Move with Alt-↑ / Alt-↓

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §8.3 (Alt-↑ / Alt-↓).

## What to build

Alt-↑ and Alt-↓ move the focused block, with its whole subtree, one place up or down among its siblings. At the first or last sibling it is a no-op (no jump to another parent). Focus and caret stay in the moved block. The move is one `editRecord` of `order` (new key from `orderBetween`), so it syncs as a move.

The position decision is a pure function in `outline.js` with unit tests.

## Acceptance criteria

- [x] Unit tests for move up, move down and both edges.
- [x] By hand: a block with children moves with them; the order survives a reload. (Verified by e2e, not by hand.)
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-nested-outline
