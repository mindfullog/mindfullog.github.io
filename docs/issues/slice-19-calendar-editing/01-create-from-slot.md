# 01 — Create an event from an empty slot

Type: AFK
**Status:** DONE

## Parent

Slice 19 README.

## What to build

Clicking (or tapping) an empty slot in the Calendar (day/week time grid, or a month day) opens a small input. Typing a title and pressing Enter creates an event block `o YYYY-MM-DD HH:MM <title>` (no time for an all-day or month-day slot) on today's Journal page. Escape or an empty title cancels. The event shows on the calendar right away.

## Acceptance criteria

- [x] Clicking the Wednesday 10:00 slot and typing `standup` creates `o <wed> 10:00 standup` on today's page.
- [x] The event shows on the calendar at Wednesday 10:00 and under Scheduled here on Wednesday's page.
- [x] Escape or an empty title creates nothing.
- [x] Works at 390px width.
- [x] `npm test` and existing e2e pass.

## Blocked by

None - can start immediately.
