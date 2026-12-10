# 02 — Multi-day range

Type: AFK
**Status:** DONE

## Parent

Slice 20 README.

## What to build

An event's date phrase can be a range of days: `o 2027 Mar 14 - 2027 Mar 16 conference`, with optional times on either side. The chip shows the range, and the calendar draws the event across every day in the week and month views.

## Acceptance criteria

- [x] `<day> - <day>` (and `to`) gives `endDate`; an end day before the start day is not a range.
- [x] The chip shows `start – end`.
- [x] An all-day multi-day event covers each day including the last one in the week and month views.
- [x] Unit tests; `npm test` passes.

## Blocked by

None - can start immediately.
