# 04 — Drag keeps the duration

Type: AFK
**Status:** TODO

## Parent

Slice 20 README.

## What to build

Dragging a ranged event in the calendar moves its whole range: the start goes to the drop slot and the end moves by the same amount.

## Acceptance criteria

- [ ] Dragging `o fri 14:30-15:30 dentist` to Thursday 09:00 gives `o <thu> 09:00-10:00 dentist`.
- [ ] Dragging a multi-day event keeps its number of days.
- [ ] Unit tests for the text rewrite; `npm test` passes.

## Blocked by

- 01-same-day-time-range
- 02-multi-day-range
