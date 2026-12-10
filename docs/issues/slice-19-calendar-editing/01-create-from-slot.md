# 01 — Create an event from an empty slot

Type: AFK
**Status:** TODO

## Parent

Slice 19 README.

## What to build

Selecting an empty slot in the Calendar (day/week time grid, or a month day) opens a small input. Typing a title and pressing Enter creates an event block `o YYYY-MM-DD HH:MM <title>` (no time for an all-day or month-day slot) on today's Journal page. Escape or an empty title cancels. The event shows on the calendar right away.

## Acceptance criteria

- [ ] Selecting the Wednesday 10:00 slot and typing `standup` creates `o <wed> 10:00 standup` on today's page.
- [ ] The event shows on the calendar at Wednesday 10:00 and under Scheduled here on Wednesday's page.
- [ ] Escape or an empty title creates nothing.
- [ ] Works at 390px width.
- [ ] `npm test` and existing e2e pass.

## Blocked by

None - can start immediately.
