# Slice 18 — Date picker: log on any date

Pick any date, past or future, and write on that day's page, or schedule a block to it. Spec: [slices.md §18](../../slices.md#18--date-picker-log-on-any-date).

## Issues

- 01-open-any-day
- 02-date-command-and-picker (independent of 01)
- 03-e2e-demo (needs 01, 02)
- 04-deploy-and-verify (needs 03)

## Depends on slices

- 06 Dates, events and calendar
- 07 Future log and month pages

## Demo (acceptance test)

1. Open the picker and choose a date 10 days ago. That day's page opens. Write a block. Reload. The block is on that day.
2. Choose a date 3 months ahead. Write a block there. It shows on that day's page and on the calendar.
3. On today's page type `o dentist`, open the date picker (`/date`), choose a date next month. The block stays on today's page and shows under Scheduled here on the chosen day.
4. Click "Today". Today's page is shown.
5. Repeat at 390px width.

Automated by issue 03. Run on the deployed site by issue 04.
