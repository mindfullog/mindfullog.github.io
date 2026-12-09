# 04 — Tasks grouped by due date

Type: AFK
**Status:** TODO

## Parent

Slice 06 README. Reference: SPEC §8.1 (Tasks).

## What to build

The Tasks screen groups open tasks as overdue, today, upcoming and undated, by each task's effective date. Marker filters still apply.

## Acceptance criteria

- [ ] Unit test for grouping with a fixed "today": day, month and year precision (a month/year counts as overdue only once it has fully passed).
- [ ] `. 2027 Mar 14 renew passport` shows under upcoming.
- [ ] With a fixed system clock, a past-dated task shows under overdue.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-dates-and-chip
