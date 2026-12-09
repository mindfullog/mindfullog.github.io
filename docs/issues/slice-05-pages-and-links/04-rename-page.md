# 04 — Rename page

Type: AFK
**Status:** DONE

## Parent

Slice 05 README. Reference: SPEC §7.2 (Renaming).

## What to build

Rename a named page from its Page screen. A new page record is created, every block on the old page moves to it, every `[[old]]` and `#old` in all block text is rewritten, and the old page becomes a tombstone. Child namespace pages are not renamed in this slice. Renaming onto an existing title is refused.

## Acceptance criteria

- [x] Unit test: rewriting text (both link forms, `#[[...]]`, case-insensitive match on the normalised title, other links untouched).
- [x] Rename `reading/books` → `reading/novels`: today's block shows `[[reading/novels]]`, the page keeps its blocks, the route updates, survives reload.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-links-and-page-screen
