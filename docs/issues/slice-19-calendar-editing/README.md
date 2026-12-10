# Slice 19 — Calendar editing

Create, edit and move events directly in the Calendar. Spec: [slices.md §19](../../slices.md#19--calendar-editing).

## Issues

- 01-create-from-slot
- 02-edit-in-place (independent of 01)
- 03-drag-to-reschedule (independent of 01, 02)
- 04-e2e-demo (needs 01, 02, 03)
- 05-deploy-and-verify (needs 04)

## Decision

A drag rewrites the date phrase at the start of the block's text as `YYYY-MM-DD HH:MM` (or `YYYY-MM-DD` for an all-day drop) and clears `dateOverride`. `dateOverride` holds no time, so the text is the only place a time can live without a data-format change.

## Depends on slices

- 06 Dates, events and calendar

## Demo (acceptance test)

1. Click the Wednesday 10:00 slot and type `standup`. The event is created and shows under Scheduled here on Wednesday's page.
2. Click the event and edit its text in place. The block on its page shows the edit.
3. Drag `o fri 14:30 dentist` to Thursday 09:00. The block's date and time change, and its chip shows Thursday 09:00.
4. Reload. The changes are kept.
5. Repeat at 390px width.

Automated by issue 04. Run on the deployed site by issue 05.
