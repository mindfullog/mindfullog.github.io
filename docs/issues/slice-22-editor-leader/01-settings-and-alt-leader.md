# 01 — Settings and the Alt leader

Type: AFK
**Status:** DONE

## Parent

Slice 22 README.

## What to build

A Keyboard section in Settings with a radio group for the in-editor leader. This issue ships one working option, `Alt+g` / `Alt+n`, plus Off, and makes `Alt+g` the default for now.

With `Alt+g/n` chosen and the caret in a block, `Alt+g` or `Alt+n` starts the slice 21 sequence (the overlay shows, the next bare key runs the action) and types nothing into the block. Keys are matched on `event.code`. The block keeps its text; a new entry is appended at the end of today as in slice 21.

The choice is kept per device in `localStorage` and read on load.

## Acceptance criteria

- [x] Settings → Keyboard shows the radio group with `Alt+g/n` selected by default.
- [x] In a block, `Alt+n` `t` appends a task block at the end of today; the original block's text is unchanged.
- [x] In a block, `Alt+g` `c` opens the Calendar and the edited block is saved.
- [x] The next key after the leader is not typed into the block.
- [x] Off disables the leader. The choice survives a reload.
- [x] Unit tests for leader matching per setting; `npm test` passes.

## Blocked by

None - can start immediately (needs slice 21 done).
