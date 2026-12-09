# 02 — Task keys

Type: AFK
**Status:** TODO

## Parent

Slice 03 README. Reference: SPEC §7.2 (`stateAt`), §8.3 (keys table).

## What to build

Tasks are completed and continued from the keyboard.

- **Cmd-Enter** (Ctrl-Enter off macOS) toggles the focused block `.` ↔ `x`, keeping priority, rest and caret position relative to the rest. On any other kind of block it does nothing. The change is one undo step, saved at once, and sets `stateAt` to the current time.
- **Enter** on a task line (`.`, or `x`) creates the new block starting with `. ` (caret after it). Other kinds behave as before (plain new block).
- **Enter on a block that holds only its signifier** (e.g. `. ` or `* . `) removes the signifier instead of creating a block, so a run of tasks ends with a double Enter.
- Key decisions stay in `editor.js` `keyAction` and `signifiers.js`; `app.js` only applies them.

## Acceptance criteria

- [ ] `keyAction` and signifier rewrite unit tests cover Cmd-Enter on `.`, `x`, `* .`, a note and an event; Enter continuation; Enter on a signifier-only line.
- [ ] By hand / Playwright: `. buy milk`, Cmd-Enter → `×`, Cmd-Enter → `•`; Cmd-Z undoes one toggle; `stateAt` changes on each toggle.
- [ ] Enter after `. a` gives a new `. ` block; Enter again leaves an empty note.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-signifiers-and-glyphs
