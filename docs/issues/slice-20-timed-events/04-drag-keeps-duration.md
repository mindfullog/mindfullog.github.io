# 04 — Drag keeps the duration

Type: AFK
**Status:** DONE

## Parent

Slice 20 README.

## What to build

Dragging a ranged event in the calendar moves its whole range: the start goes to the drop slot and the end moves by the same amount.

## Acceptance criteria

- [x] Dragging `o fri 14:30-15:30 dentist` to Thursday 09:00 gives `o <thu> 09:00-10:00 dentist`.
- [x] Dragging a multi-day event keeps its number of days.
- [x] Unit tests for the text rewrite; `npm test` passes.

## Blocked by

- 01-same-day-time-range
- 02-multi-day-range
