# 04 — Shortcut overlay (`?`)

Type: AFK
**Status:** DONE

## Parent

Slice 21 README.

## What to build

`?` outside a text field opens an overlay with every shortcut, built from the registry and grouped in columns:

- **Go**: the `g·` tree
- **New**: the `n·` tree
- **Editor**: `Cmd/Ctrl+Enter` toggle task, `Tab` / `Shift+Tab` indent and outdent, `Cmd/Ctrl+Z` undo, `Cmd/Ctrl+Shift+Z` redo, `Alt+↑/↓` move block
- **Global**: `?` this overlay, `Cmd/Ctrl+K` palette

Keys show as `Cmd` on macOS and `Ctrl` elsewhere. `?` again, `Esc` or a click closes it. The same guards as 01 apply. On touch devices (no fine pointer) the overlay never opens.

## Acceptance criteria

- [x] `?` opens the overlay with the four groups and every entry of the registry.
- [x] `?`, `Esc` and a click close it.
- [x] Modifier names follow the platform.
- [x] Not shown on a touch device or at 390px width with touch emulation.
- [x] The overlay is reachable by keyboard and labelled as a dialog.

## Blocked by

- 01-go-sequences
