# 04 — Meditation write-back

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9 (Meditation).

## What to build

When a meditation timer ends, without asking, the timer block becomes a plain `Meditation` block and a sibling `= meditate <minutes>` is added after it. This also happens if the timer ended while the page was closed.

## Acceptance criteria

- [x] `/med 1` completes on its own; the block reads `Meditation` and has no timer.
- [x] A sibling `= meditate 1` follows it.
- [x] A meditation that ended while the app was closed is written on next load, once.

## Blocked by

- 02-timer-block
