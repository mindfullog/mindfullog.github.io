# 05 — Tasks screen

Type: AFK
**Status:** DONE

## Parent

Slice 03 README. Reference: SPEC §8.1 (Tasks screen, navigation), §4.2 (`views.js`).

## What to build

A second screen listing every open task from every page.

- **Navigation**: Tasks becomes enabled in the sidebar and the bottom bar; Journal and Tasks switch without a full reload (hash route is fine). Current screen is marked `aria-current`. Back/forward work.
- **`src/views.js`** (pure, `node --test`): `openTasks(blocks, pages)` returns every live block whose signifier is `.`, from any page, ordered by page (newest journal day first, then named pages) and by outline order within a page. No date grouping yet (slice 06).
- **Screen**: each task shows its glyph, rendered text and the page title it lives on; the page title links to that day in the Journal. Empty state when there are none.
- Read-only in this issue; editing in place is issue 06.
- Add new modules to the precache. Works at 390px.

## Acceptance criteria

- [x] `views.js` unit tests: includes `.` only (not notes, `x`, `>`, `~`), includes nested sub-tasks, excludes deleted blocks and blocks on deleted pages, ordering.
- [x] Open tasks typed today and yesterday (fixed system date) both appear; a done one does not.
- [x] Switching Journal ↔ Tasks keeps Journal edits; reload on the Tasks route opens Tasks; works offline.
- [x] `npm test` and `npm run e2e` pass, desktop and 390px.

## Blocked by

- 01-signifiers-and-glyphs
