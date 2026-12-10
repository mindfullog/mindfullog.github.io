# 01 — Symbol toolbar

Type: AFK
**Status:** TODO

## Parent

Slice 17 README.

## What to build

On the phone layout, while a block is being edited, a toolbar sits above the keyboard with `.` `o` `-` `<` `x` `!` `=` `[[` `/`, indent and outdent. A symbol button sets that signifier on the block (or inserts `[[`, `/` at the caret, opening their menus); indent and outdent act like Tab and Shift-Tab. Pressing a button keeps the focus and the keyboard open. The bottom bar is hidden while the toolbar shows. The `/` and `[[` popups are placed above the toolbar.

## Acceptance criteria

- [ ] The toolbar shows only at phone width while a block textarea has focus.
- [ ] Each symbol button gives the same result as typing the symbol at the start of the block; `[[` and `/` open their menus.
- [ ] Indent and outdent match Tab and Shift-Tab, undo included.
- [ ] The textarea keeps focus after a button press.
- [ ] The viewport meta sets `interactive-widget=resizes-content`.

## Blocked by

None - can start immediately.
