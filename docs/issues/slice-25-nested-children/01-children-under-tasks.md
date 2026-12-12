# 01 — Children under tasks

Type: AFK
**Status:** TODO

## Parent

Slice 25 README.

## What to build

A pure subtree query: every live descendant of a block, in outline order, at any depth. Built on the existing tree builder and unit tested.

On the Tasks screen, every task shows its subtree read-only under it. Each child is rendered with its glyph and the existing block markdown, indented by depth. The subtree starts collapsed with a toggle that shows the descendant count, for example "▸ 2". Expanding it is per view and lasts for the session only. A task with no children shows no toggle. Inside an expanded subtree, children folded on their source page stay folded.

An open sub-task is still listed as its own item in its group and also appears under its parent. Grouping and the marker filter look only at top-level items, never at children: a parent does not match `@home` because a child has it.

When a child is added, edited or deleted, the open Tasks screen updates. The task being edited stays editable as it is today.

## Acceptance criteria

- [ ] The subtree query returns all live descendants in outline order and skips deleted ones. Unit tests cover depth 3 and siblings.
- [ ] A task with 2 nested children shows "▸ 2". Expanding shows both with their glyphs.
- [ ] Collapse and expand survive switching to another screen and back within the session.
- [ ] A nested open sub-task appears both in its own group and under its parent.
- [ ] The marker filter does not match a parent through its children.
- [ ] Editing a child on its Journal page updates the expanded subtree on Tasks.
- [ ] `npm test` passes.

## Blocked by

None - can start immediately.
