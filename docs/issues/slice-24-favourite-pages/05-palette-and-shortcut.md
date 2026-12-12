# 05 — Palette command and `p s` shortcut

Type: AFK
**Status:** TODO

## Parent

Slice 24 README.

## What to build

A `/favourite` palette command, offered only on the page screen, that toggles the current page; its label reads "Add to favourites" or "Remove from favourites". A new `p` (Page) branch in the shortcut registry with leaf `s` (Star), help section `pages`. The branch resolves and shows in the next-key overlay only on the page screen (not the Journal feed). It works through every in-editor leader; the Alt leader label becomes "Alt+g / Alt+n / Alt+p".

## Acceptance criteria

- [ ] `/favourite` toggles the open page and its label reflects state; not offered off the page screen.
- [ ] `p s` toggles the open page; on other screens `p` does nothing and the overlay does not list it.
- [ ] `Alt+p s` (and `Ctrl+; p s`, `Ctrl+d p s`) works with the caret in a block.
- [ ] The `?` overlay and Help shortcuts section list `p s` from the registry.
- [ ] Unit tests for the screen gate; `npm test` passes.

## Blocked by

- 01-favourite-record-and-star
