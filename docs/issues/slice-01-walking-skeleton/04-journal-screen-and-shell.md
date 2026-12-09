# 04 — Journal screen and shell

Type: AFK
**Status:** TODO

## Parent

Slice 01 README. Reference: SPEC §8.1, §8.3 (partial), §8.10 (Start day, partial); GLOSSARY.

## What to build

The shell and today's page, with top-level blocks only.

- **Shell**: sidebar on desktop (≥900px) and a bottom bar at phone width. Only Journal is enabled; the other screens from §8.1 are shown disabled or omitted.
- **Today's page**: heading is today's date (`YYYY-MM-DD`, plus a readable weekday). On first open of the day, create the page record (`kind: 'journal'`) if missing and focus an empty block at the end.
- **Blocks**: top-level only, sorted by `order`. The focused block is a single autosizing `<textarea>`; every other block is a rendered `<div>` with plain text (`x-text`, no HTML rendering yet).
- **Keys**:
  - Enter: save, create a new sibling block below with `orderBetween(current, next)`, focus it.
  - Backspace in an empty block: delete it (tombstone) and focus the previous block with the caret at the end.
  - Clicking a rendered block focuses it with its raw text.
- **Writes**: every change goes through `records.js` (new HLC from the clock, `editRecord` or `deleteRecord`) and `store.putRecord`. Text edits are saved on input (debounced ≤300ms) and on blur, so a reload straight after typing keeps the text.
- An empty block that was never typed in need not be saved; a block exists in the store once it has text or was saved by Enter.
- Layout works at 390px width; textarea font size ≥16px so iOS does not zoom.

Code layout: `src/app.js` (Alpine component), `src/editor.js` (key handling, focus and caret), `src/main.js` wires them. Keep decisions that do not need the DOM (which block to focus after delete, order of the new block) in pure functions with `node --test` tests.

## Acceptance criteria

- [ ] Demo steps 1–3 pass by hand on desktop and at 390px.
- [ ] Pure helpers have unit tests.
- [ ] No `innerHTML` or `x-html`.

## Blocked by

- 03-indexeddb-store
