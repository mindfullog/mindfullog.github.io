# Slice 09 — Recurrence and routines

Repeating tasks, repeating events and daily routines. Spec: [slices.md §09](../../slices.md#09--recurrence-and-routines), [SPEC.md](../../SPEC.md) §8.2 (recurrence grammar), §8.4 (recurring tasks, events, routines), §8.10 (Routines checklist), §9.1 (`meta/routine-checks/`).

## Issues

- 01-recurrence-grammar
- 02-complete-recurring-task (needs 01)
- 03-calendar-recurrence (needs 01)
- 04-routines-checklist (needs 01)
- 05-routine-checks-export (needs 04)
- 06-e2e-demo (needs 01–05)
- 07-deploy-and-verify (needs 06)

## Depends on slices

- 06 Dates, events and calendar

## Demo (acceptance test)

1. Complete `. every 1w weekly review`, which has 2 sub-tasks. A new open occurrence is created for next week, with its sub-tasks open.
2. The calendar month view shows `o every month 14 rent` on the 14th of each month. The week view shows `o every day 07:00 walk` in the 07:00 slot each day.
3. `o every day 07:00 walk` appears in today's routines. Tick it. Tomorrow, using a fixed date, it is unticked again.
4. Export. `meta/routine-checks/` contains the check.

Automated by issue 06. Run on the deployed site by issue 07.
