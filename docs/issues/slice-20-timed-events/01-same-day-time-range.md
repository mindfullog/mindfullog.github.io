# 01 — Same-day time range

Type: AFK
**Status:** DONE

## Parent

Slice 20 README.

## What to build

An event's date phrase can end with a time range: `o fri 14:30-15:30 dentist`, `o fri 2pm to 3pm dentist`, or a range alone on a journal page (`o 14:30-15:30 call`). The chip shows the date with the range (`… 14:30–15:30`) and the calendar's day and week views draw the event from start to end.

## Acceptance criteria

- [x] `14:30-15:30`, `14:30–15:30`, `2pm to 3pm` and `2pm-3pm` after a date give `time` and `endTime`.
- [x] An end not after the start is not a range (the start time is kept).
- [x] The chip shows `date start–end`.
- [x] The calendar event has an `end`.
- [x] Unit tests in `dates.test.js` and `views.test.js`; `npm test` passes.

## Blocked by

None - can start immediately.
