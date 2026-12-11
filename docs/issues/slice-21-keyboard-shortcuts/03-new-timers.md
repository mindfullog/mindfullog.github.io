# 03 — New timers

Type: AFK
**Status:** DONE

## Parent

Slice 21 README.

## What to build

`n f` (focus) and `n m` (meditation) append a new block at the end of today, as 02 does, holding `/pomo ` or `/med ` with the slash-command completion open. Typing minutes and an intention, then Enter, starts the timer exactly as typing the command by hand does. Nothing starts until Enter.

## Acceptance criteria

- [x] `n f` gives a block `/pomo ` with the completion popup open; `20 write` then Enter starts a 20-minute pomodoro with intention `write`.
- [x] `n m` gives a block `/med `; Enter starts a meditation of the default length from Settings.
- [x] `Esc` without Enter leaves no running timer.

## Blocked by

- 02-new-entries
