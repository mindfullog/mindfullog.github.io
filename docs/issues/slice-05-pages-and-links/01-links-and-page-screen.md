# 01 — Links and page screen

Type: AFK
**Status:** TODO

## Parent

Slice 05 README. Reference: SPEC §7.2 (page IDs, implicit creation), §8.1 (Page screen), §8.2 (markers).

## What to build

A block that links a page shows the link, and the link opens that page with its blocks and Linked references.

- Pure parsing of `[[page]]`, `#tag` and `#[[title with spaces]]` from block text; `#tag` is the same link as `[[tag]]`. Page IDs from the normalised title.
- Unfocused blocks render links as clickable; raw text when focused.
- Writing a block that links a page creates the named page record implicitly if missing.
- Page route (e.g. `#/page/<title>`) and Page screen: the page's blocks, editable with the same outliner as journal days, then "Linked references" (blocks on other pages linking here, each with its source page).
- Phone width works.

## Acceptance criteria

- [ ] Unit tests: link parsing (both forms, `#` only after space or line start, inside markdown), title normalisation.
- [ ] Clicking `[[reading/books]]` opens the page; typing a block there persists after reload.
- [ ] A block linking the page appears under Linked references; removing the link removes it.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
