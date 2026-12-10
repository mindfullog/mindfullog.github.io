# 03 — Drag an event to reschedule

Type: AFK
**Status:** TODO

## Parent

Slice 19 README.

## What to build

Single events can be dragged to another slot. A drop rewrites the date phrase at the start of the block's text to the new `YYYY-MM-DD HH:MM` (or `YYYY-MM-DD` when dropped on an all-day / month cell), inserting one when the block had none (a block dated by its journal page), and clears `dateOverride`. Recurring events and routines are not draggable.

## Acceptance criteria

- [ ] Dragging `o fri 14:30 dentist` to Thursday 09:00 changes the block to `o <thu> 09:00 dentist`; its chip shows Thursday 09:00.
- [ ] Dragging to a month cell gives an all-day event on that day.
- [ ] A block with a `dateOverride` drops it on drag.
- [ ] Recurring events cannot be dragged.
- [ ] Unit tests for the text rewrite; `npm test` passes.

## Blocked by

None - can start immediately.
