# 01 — Open any day

Type: AFK
**Status:** DONE

## Parent

Slice 18 README.

## What to build

A date picker in the Journal header, and on a day page's header, that opens any day. A past day opens in the Journal feed even when it has no page yet; a future day opens as its page (as today). A "Today" button goes back to the Journal at today. Writing on the opened day stores the blocks on that day, like today's page.

## Acceptance criteria

- [x] Picking a past day with no page shows that day in the Journal feed; a block written there is on that day after reload.
- [x] Picking a future day opens its page; a block written there shows on that page and on the calendar.
- [x] "Today" returns to the Journal with today at the top.
- [x] Works at 390px width.
- [x] `npm test` and existing e2e pass.

## Blocked by

None - can start immediately.
