# 01 — Timer state

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9, §4.2 (`timers.js`).

## What to build

A pure `timers.js` that works on `timer: { kind, startedAt, durationMs, pausedAt?, pausedMs, phase, cycle }`. Given the state and a `now`, it returns remaining time and whether the phase has ended. It provides start, pause, resume and next-phase transitions. Pomodoro phases go focus → break → focus …, with a long break after every 4th focus. The countdown is always computed from timestamps.

## Acceptance criteria

- [x] Unit tests: remaining time while running, while paused, after resume (paused time excluded).
- [x] Unit tests: phase ends exactly at `durationMs`; remaining never goes below 0.
- [x] Unit tests: pomodoro phase order, long break on cycle 4, cycle counter increments after a break.
- [x] Unit tests: parse `/pomo [minutes] [intention]` and `/med [minutes]` arguments with defaults.
- [x] `npm test` passes.

## Blocked by

None - can start immediately.
