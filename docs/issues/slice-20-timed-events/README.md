# Slice 20 — Timed events with start and end

Events that span a start and an end time, or several days. Spec: [slices.md §20](../../slices.md#20--timed-events-with-start-and-end).

## Issues

- 01-same-day-time-range
- 02-multi-day-range (independent of 01)
- 03-chip-edits-range (needs 01, 02)
- 04-drag-keeps-duration (needs 01, 02)
- 05-e2e-demo (needs 01–04)
- 06-deploy-and-verify (needs 05)

## Decision

The range lives in the block's text only, like the time in slice 19: `dateOverride` holds no time, so the data format does not change. `parseDate` gives `endDate` and `endTime` (null when there is no range), and its span covers the whole range, so the chip, the calendar and a drag replace it as one phrase. A typed range whose end is not after its start is not read as a range. Notifications (16) are not built yet; when they are, they fire at the event's `time`, which is the range's start.

## Depends on slices

- 06 Dates, events and calendar

## Demo (acceptance test)

1. Type `o fri 14:30-15:30 dentist`. The chip shows Friday 14:30–15:30.
2. The calendar day view draws the event from 14:30 to 15:30.
3. `o 2027 Mar 14 - 2027 Mar 16 conference` shows across 3 days in the week and month views.
4. Change the end time in the chip. The calendar updates.
5. An end time before the start time is rejected with a message.

Automated by issue 05. Run on the deployed site by issue 06.
