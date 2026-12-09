# 07 — Cmd-K palette

Type: AFK
**Status:** DONE

## Parent

Slice 05 README. Reference: SPEC §8.1 (Cmd-K palette), §8.14.

## What to build

Cmd-K (Ctrl-K off macOS, and a palette icon in the top bar on phones) opens a palette backed by `search.js`: page titles and block text, keyboard navigable. Choosing a page opens it; choosing a block opens its page and focuses or scrolls to it. A query that matches no title offers "Create page '<query>'". `/` actions in the palette are out of scope until later slices.

## Acceptance criteria

- [x] Cmd-K, type `dune`: the Dune block is found and opens its page.
- [x] Type a new name, choose "Create page": the page opens and exists after reload.
- [x] Esc closes; works at 390px.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 03-search-and-link-autocomplete
