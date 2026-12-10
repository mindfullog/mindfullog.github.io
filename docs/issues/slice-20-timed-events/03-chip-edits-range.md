# 03 — The chip edits start and end

Type: AFK
**Status:** TODO

## Parent

Slice 20 README.

## What to build

The date editor of an event chip gets start time, end time and end day inputs. A change rewrites the date phrase in the block's text, so the calendar shows the new range. An end before the start is rejected with a toast and nothing changes.

## Acceptance criteria

- [ ] Changing the end time rewrites the range in the text; the calendar shows the new end.
- [ ] Setting an end on an event without one adds a range.
- [ ] An end before the start shows a toast and leaves the block unchanged.
- [ ] Unit tests for the text rewrite; `npm test` passes.

## Blocked by

- 01-same-day-time-range
- 02-multi-day-range
