# 04 — Habit chips in today's header

Type: AFK
**Status:** TODO

## Parent

Slice 10 README. Reference: SPEC §8.8, §8.10 (section 4).

## What to build

Today's header shows boolean habits that have no entry today, as one row of chips. Tapping a chip adds `= <habit>` to today's page, and the chip goes away.

## Acceptance criteria

- [ ] A boolean habit with no entry today shows a chip. A quantified habit does not.
- [ ] Tapping the chip adds `= read` to today and hides the chip.
- [ ] The section is hidden when it has no chips.

## Blocked by

- 02-habit-entries
