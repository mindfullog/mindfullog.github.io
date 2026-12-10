# 03 — Pomodoro cycle and write-back

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9 (Pomodoro).

## What to build

When a focus phase ends, the timer block asks the user to confirm or edit the intention. On confirmation, two sibling blocks are inserted above it: `Pomodoro: <intention>` and `= pomodoro 1`, and the timer moves to the break phase. Breaks then lead into the next focus; every 4th break is a long break. Skipping or abandoning a focus phase writes nothing.

## Acceptance criteria

- [x] At the end of focus, a confirm field with the intention appears; editing it changes the written text.
- [x] Confirming inserts `Pomodoro: <intention>` and `= pomodoro 1` above the timer block, and the habit dashboard counts it.
- [x] Skip moves to the next phase without writing blocks.
- [x] A focus phase that ended while the page was closed still asks on next load.
- [x] Break → focus and long-break-on-4th transitions work.

## Blocked by

- 02-timer-block
