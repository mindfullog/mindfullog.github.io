# Slice 25 — Nested children in views

A block's nested children are shown as part of it, Logseq-style: under each task on the Tasks screen and under each linking block in Linked references. Spec: [slices.md §25](../../slices.md#25--nested-children-in-views).

## Issues

- 01-children-under-tasks
- 02-children-under-references (needs 01)
- 03-reference-dedupe (needs 02)
- 04-block-anchor-route (needs 01)
- 05-help-and-spec (needs 01–04)
- 06-e2e-demo (needs 01–04)
- 07-deploy-and-verify (needs 05, 06) — HITL

## Decision

Children are read-only in v1. They render in outline order with their glyphs, of every kind: notes, events, sub-tasks, done items. Editing in place inside a view (an outliner across pages) is deferred. Clicking a child opens it on its own page instead.

Tasks screen: a task's subtree is collapsed by default, with a count of its descendants. The expand toggle belongs to the view and lasts for the session only. Inside an expanded subtree the source page's fold state applies. An open sub-task keeps its own top-level item and is also shown under its parent. Grouping (overdue, today, upcoming, undated) and the marker filter use only the top-level item.

Linked references: a linking block's subtree follows the source page's fold state, and its fold arrows write that same state (`saveFold`, kept per device, not synced). A child does not inherit its parent's link: it is a reference only through the parent's subtree. A linking block whose ancestor links the same page is not listed separately, because it is already inside the ancestor's subtree. On the Tasks screen, by contrast, a sub-task is listed twice, on purpose.

Block anchor: a route form `<page or journal href>?block=<id>` opens the page, unfolds the block's ancestors, scrolls to the block and focuses it. The block may be on a past journal day, which opens in the Journal feed. An unknown or deleted id opens the page without focusing anything.

Live refresh: the Tasks screen derives its items from records already. The Page screen re-derives its references when `session.show` fires.

Out of scope: subtrees in Scheduled here, Open from earlier, the Future Log or the calendar popover, and link inheritance (path-refs) for queries.

## Depends on slices

- 02 Outliner (nesting, folds)
- 04 Tasks screen
- 05 Pages and links

## Demo (acceptance test)

1. Write the task `. pack` with a nested note `- check weather` and an event `o 18:00 taxi`. On Tasks, `pack` shows "▸ 2". Expand it. Both children render with their glyphs.
2. Nest the sub-task `. passport` under `pack`. It is listed on its own and also under `pack`.
3. Write `#reading` with a child `chapter 3`. Open `reading`. The reference shows `chapter 3` under it. Add `#reading` to the child too. The reference is listed once.
4. Fold the `#reading` block on its journal day, then click `chapter 3` in the reference. The day opens with the parent unfolded, scrolled to `chapter 3`, and the caret in it.
5. Edit `chapter 3` on a second paired device. The open Page screen updates.
