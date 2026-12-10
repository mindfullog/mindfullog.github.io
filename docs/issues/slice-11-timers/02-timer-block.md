# 02 — Timer block

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9, §7.2.

## What to build

`/pomo [minutes] [intention]` and `/med [minutes]` in the editor turn the current block into a timer block: the block gets a `timer` field and renders inline with a live countdown and pause / resume / stop controls. The user can keep editing other blocks while it runs. The state is saved on the block, so a reload resumes with the correct remaining time. Stop deletes the timer block.

## Acceptance criteria

- [x] `/pomo 25 write spec` creates a running pomodoro timer block showing the intention and a countdown.
- [x] `/med 10` creates a running meditation timer block.
- [x] Pause freezes the countdown; resume continues it; stop deletes the block.
- [x] Reload mid-countdown resumes with the correct remaining time.
- [x] Other blocks stay editable while the timer runs.
- [x] Layout works at 390px width.

## Blocked by

- 01-timer-state
