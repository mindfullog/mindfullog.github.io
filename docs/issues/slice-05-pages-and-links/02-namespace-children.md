# 02 — Namespace children

Type: AFK
**Status:** DONE

## Parent

Slice 05 README. Reference: SPEC §7.2 (namespaces), §8.1, §8.7.

## What to build

A namespace page lists its direct child pages as links. Opening `reading` when `reading/books` exists shows `books`, even if `reading` itself has no blocks (the page exists implicitly as a namespace).

## Acceptance criteria

- [x] Unit test: direct children of a namespace (not grandchildren, not tombstones).
- [x] `reading` lists `books`; clicking it opens `reading/books`.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-links-and-page-screen
