# Slice 06 — Dates, events and calendar

Dated tasks and events show where they belong. Spec: [slices.md §06](../../slices.md#06--dates-events-and-calendar), [SPEC.md](../../SPEC.md) §7.2 (`dateOverride`), §8.1 (Tasks, Calendar), §8.2 (date, time, `o`), §8.10 (item 2).

## Issues

- 01-dates-and-chip
- 02-chip-override (needs 01)
- 03-scheduled-here (needs 01)
- 04-tasks-by-due-date (needs 01)
- 05-calendar-screen (needs 01)
- 06-e2e-demo (needs 01–05)
- 07-deploy-and-verify (needs 06)

## Depends on slices

- 05 Pages and links

## Demo (acceptance test)

1. Type `o fri 14:30 dentist`. A chip shows the date of next Friday. The block stays on today's page.
2. Open Friday's page. The block is under Scheduled here and can be edited there.
3. Open the Calendar. The week view shows an hour grid, with the dentist event in the 14:30 slot on Friday. An untimed event shows in the all-day row.
4. Switch to month view. A day with 5 events shows "+N more".
5. Type `. march planning`, which chrono reads as a date. Remove the chip. The block has no date, and it stays undated after a reload.
6. Type `. 2027 Mar 14 renew passport`. The Tasks screen shows it under upcoming.
7. Using a fixed system date, an overdue task appears under overdue.
8. At 390px width the Calendar opens in day view.

Automated by issue 06. Run on the deployed site by issue 07.
