# 04 — Summary when the app opens

Type: AFK
**Status:** DONE

## Parent

Slice 16 README.

## What to build

When notifications are on, unlocking the app or bringing it to the foreground raises a summary notification: the number of open tasks due today (and their first titles) and events in the next hour. No notification when there is nothing to say. At most one summary per 30 minutes.

## Acceptance criteria

- [x] A pure `dueSummary(records, now)` gives the title and body, or null.
- [x] Fires on unlock and on `visibilitychange` to visible.
- [x] Unit tests; `npm test` passes.

## Blocked by

- 03-notifications-setting-and-timers
