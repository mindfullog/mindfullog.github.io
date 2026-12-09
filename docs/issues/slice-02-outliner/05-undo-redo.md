# 05 — Undo and redo

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §8.3 (Undo, Cmd-Z / Shift-Cmd-Z).

## What to build

Cmd-Z undoes and Shift-Cmd-Z redoes (Ctrl on non-Mac) the last outline change: text edits, indents and outdents, moves (keys and drag, if 04 is merged), new blocks and subtree deletes. The stack is in memory, per session, and cleared on reload.

- An undo or redo is written as a **new version** of each affected record (new HLC, `base` set to the current version), never as a rollback of the HLC, so it syncs like any other edit. Undoing a delete writes the blocks back un-deleted with their previous data.
- Typing is grouped: a run of typing in one block is one undo step (break the group on focus change, a structural change, or a pause of about a second).
- A new step after an undo clears the redo stack.
- The browser's own textarea undo must not fight this: handle the key in the editor and prevent the default.

The stack logic (push, group, undo, redo, which records to write) is a pure module with unit tests; the editor only applies the records it returns.

## Acceptance criteria

- [x] Unit tests for grouping, undo, redo, redo cleared by a new step, and undo of a subtree delete.
- [x] By hand: delete a parent, undo (children are back), redo (gone again); undo an indent and a move. (Verified by e2e, not by hand.)
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 02-move-with-keys
- 03-delete-subtree
