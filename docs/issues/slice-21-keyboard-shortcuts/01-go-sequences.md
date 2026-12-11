# 01 — Go sequences

Type: AFK
**Status:** DONE

## Parent

Slice 21 README.

## What to build

Pressing `g` outside a text field shows a small overlay of the next keys, and the next key opens a screen: `j` Journal, `d` today (Journal scrolled to today, as the Today button), `t` Tasks, `p` Pages, `c` Calendar, `f` Future, `h` Habits, `s` Settings. Navigation is by hash route, so Back and Forward work.

This issue lays down the shared shortcut registry and the pure sequence resolver the later issues extend. Behaviour kept from `~/diary`: the overlay shows as soon as the root is pressed, a sequence times out after 4 seconds, `Esc` or a click cancels, and an unknown key cancels silently.

Shortcuts are ignored while focus is in an input, textarea, select or contenteditable, while the vault is locked, and while another overlay is open (palette, review, audit, timer full screen, date editor). Modified keys (`Cmd`, `Ctrl`, `Alt`) never start a bare sequence, so `Cmd+K` and browser keys are unaffected.

## Acceptance criteria

- [x] `g` then each of `j d t p c f h s` opens its screen.
- [x] The next-key overlay lists the `g·` children with their labels.
- [x] Timeout after 4 s, `Esc`, click and an unknown key each close the overlay and reset the sequence.
- [x] Typing `g` in a block, the palette field or any input types the letter and starts nothing.
- [x] Nothing fires on the lock screen or while the palette, review or audit overlay is open.
- [x] Unit tests for the resolver (complete, pending, unknown key, leaf at depth 1); `npm test` passes.

## Blocked by

None - can start immediately.
