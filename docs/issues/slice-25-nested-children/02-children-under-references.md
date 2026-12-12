# 02 — Children under references

Type: AFK
**Status:** DONE

## Parent

Slice 25 README.

## What to build

In a page's Linked references, every linking block shows its subtree read-only under it, rendered like the Tasks subtree in 01: glyph, markdown, indented by depth. Each child follows the fold state of its source page. A folded child hides its descendants, and its fold arrow toggles the same shared fold state, so the source page changes too.

A child does not count as a reference on its own just because its parent links the page.

The Page screen re-derives its references when records change through sync or an edit elsewhere, so the subtrees stay current while the page is open.

## Acceptance criteria

- [x] `#reading` with a child `chapter 3`: the reference on `reading` shows `chapter 3` under it.
- [x] Folding the child's parent on the source page hides the children in the reference, and the reverse also holds.
- [x] A grandchild without a link is still shown, inside the subtree.
- [ ] A remote edit to a child updates the open Page screen without a reload.
- [x] Unit tests cover the references query with subtrees. `npm test` passes.

## Blocked by

- 01-children-under-tasks (subtree query)
