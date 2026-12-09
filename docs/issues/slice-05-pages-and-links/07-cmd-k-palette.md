# 07 — Cmd-K palette

Type: AFK
**Status:** TODO

## Parent

Slice 05 README. Reference: SPEC §8.1 (Cmd-K palette), §8.14.

## What to build

Cmd-K (Ctrl-K off macOS, and a palette icon in the top bar on phones) opens a palette backed by `search.js`: page titles and block text, keyboard navigable. Choosing a page opens it; choosing a block opens its page and focuses or scrolls to it. A query that matches no title offers "Create page '<query>'". `/` actions in the palette are out of scope until later slices.

## Acceptance criteria

- [ ] Cmd-K, type `dune`: the Dune block is found and opens its page.
- [ ] Type a new name, choose "Create page": the page opens and exists after reload.
- [ ] Esc closes; works at 390px.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

- 03-search-and-link-autocomplete
