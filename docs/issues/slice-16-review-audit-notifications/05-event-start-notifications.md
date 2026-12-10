# 05 — Event start notifications

Type: AFK
**Status:** TODO

## Parent

Slice 16 README.

## What to build

While the app is open and notifications are on, a timed event (an `o` block with a time, recurring ones included) raises a notification a set number of minutes before it starts. Settings has "Notify before events (minutes)", default 10. Each occurrence notifies once.

## Acceptance criteria

- [ ] A pure `upcomingAlerts(records, { now, lead, window })` gives the occurrences whose alert time is due.
- [ ] Changing the minutes in Settings applies at once.
- [ ] All-day events do not notify.
- [ ] Unit tests; `npm test` passes.

## Blocked by

- 03-notifications-setting-and-timers
