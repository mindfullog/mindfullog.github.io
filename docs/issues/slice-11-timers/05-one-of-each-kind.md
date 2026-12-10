# 05 — One timer of each kind

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9.

## What to build

At most one pomodoro and one meditation run at a time. Starting a second timer of a kind that already runs shows an in-app prompt; confirming stops (deletes) the first timer block and starts the new one; cancelling leaves the first running and the block unchanged. A pomodoro and a meditation may run together.

## Acceptance criteria

- [x] A second `/pomo` while one runs shows a prompt.
- [x] Confirm deletes the old timer block and starts the new one.
- [x] Cancel keeps the old timer; the new block is not turned into a timer.
- [x] A meditation can start while a pomodoro runs, without a prompt.

## Blocked by

- 02-timer-block
