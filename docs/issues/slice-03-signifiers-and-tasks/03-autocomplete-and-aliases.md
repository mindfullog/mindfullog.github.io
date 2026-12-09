# 03 — Autocomplete and `/` aliases

Type: AFK
**Status:** TODO

## Parent

Slice 03 README. Reference: SPEC §4.1 (textarea-caret), §8.2 (`/` aliases), §8.3 (Autocomplete).

## What to build

The single autocomplete mechanism from SPEC §8.3, wired to its first trigger: `/` offering the signifier aliases.

- **Vendor `textarea-caret`** pinned exactly, with source and SHA-256 in `vendor/VERSIONS.md`, and add it to the precache.
- **Mechanism** (in `editor.js`, with its pure parts unit-tested): on each `input`, check `value.slice(0, selectionStart)` for a trigger; `/` counts only at the start of the line or after a space. The query is the text between trigger and caret. The mode registry must make adding `[[`, `#` and `=` later (slices 05, 10) a matter of adding a mode, not changing the mechanism.
  - Matching: case-insensitive prefix/substring on alias name is enough for this slice (MiniSearch arrives in 05). No match → popup closed.
  - Popup placed at the caret using textarea-caret coordinates; stays on screen at 390px.
  - While open: ↑/↓ select, Enter or Tab accept, Esc closes. Enter and Tab never create or indent a block while it is open.
  - Closes when the caret leaves the trigger range or the trigger is deleted, and on blur.
- **`/` aliases**: `/note` `/task` `/done` `/migrate` `/cancel` `/event` `/idea` `/priority`. Accepting removes `/query` and rewrites the block's signifier prefix via `signifiers.js` (`/priority` toggles `*`). `/schedule` is left out until `<` exists (slice 07).
- Accepting is **one undo step**, separate from the typing before it.

## Acceptance criteria

- [ ] Unit tests: trigger detection (start of line, after space, not inside a word), query extraction, alias rewrite of each signifier including priority.
- [ ] Type `/`, choose "task" with ↑/↓ + Enter: the line becomes `. ` and no new block is created. Same with Tab and with a typed query `/ta`.
- [ ] Esc closes the popup; `a/b` does not open it; Cmd-Z after accepting restores `/ta` text, not an empty block.
- [ ] Popup is visible and usable at 390px.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-signifiers-and-glyphs
