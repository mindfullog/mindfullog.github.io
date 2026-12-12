# 04 — Show the chosen leader

Type: AFK
**Status:** DONE

## Parent

Slice 22 README.

## What to build

Wherever shortcuts are listed, show how to reach them from inside a block with the chosen leader: the `?` overlay gets an "In a block" line (`Alt+n then t`, `Ctrl+; n t`, or "Esc first" when Off), and the sidebar tooltips add it (`Calendar (g c · in a block: Alt+g c)`). Settings → Keyboard gets a "Show all shortcuts (?)" link that opens the overlay. Changing the setting updates them without a reload.

## Acceptance criteria

- [x] The `?` overlay shows the in-block form for each chosen leader, and "Esc first" for Off.
- [x] Sidebar tooltips show the in-block form.
- [x] Changing the setting updates both at once.
- [x] The Settings link opens the `?` overlay.

## Blocked by

- 01-settings-and-alt-leader
