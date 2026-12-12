# 04 — Block anchor route

Type: AFK
**Status:** TODO

## Parent

Slice 25 README.

## What to build

A route that opens a block on its own page: `<page or journal href>?block=<id>`. It opens the page the block is on. Past journal days open in the Journal feed, and future days, named pages and future logs open in the Page screen. It unfolds the block's folded ancestors, scrolls the block into view and puts the caret in it. Back returns to where the click came from. An unknown or deleted id opens the page without focusing anything.

Clicking a read-only child on the Tasks screen or in Linked references navigates to this route.

## Acceptance criteria

- [ ] The route is parsed for named pages, future logs, future days and past journal days. Unit tests cover the parsing.
- [ ] Clicking a child whose parent is folded opens its page unfolded, with the child in view and focused.
- [ ] A child on a journal day 10 days ago opens in the Journal feed, scrolled to it.
- [ ] Back returns to Tasks or to the referencing page.
- [ ] An unknown id opens the page without error.
- [ ] `npm test` passes.

## Blocked by

- 01-children-under-tasks
