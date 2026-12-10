# Slice 16 — Review, audit and notifications

A weekly or monthly look back, a tidy link graph, and timely nudges. Spec: [slices.md §16](../../slices.md#16--review-audit-and-notifications), SPEC §8.7, §8.12, §8.13.

## Issues

- 01-review-overlay
- 02-link-audit (independent of 01)
- 03-notifications-setting-and-timers (independent)
- 04-open-summary (needs 03)
- 05-event-start-notifications (needs 03)
- 06-e2e-demo (needs 01–05)
- 07-deploy-and-verify (needs 06)

## Decisions

- Stats are pure functions over all records, so they are unit-tested without a browser; the overlay and the audit only render them.
- A task counts as completed in a period when it is `x` and its `stateAt` (time of the last signifier change) falls in it; with no `stateAt`, the wall time of its last edit (HLC). Blocks migrated count the same way by `>`. A signifier typed by hand now sets `stateAt` too, as Ctrl-Enter and the chip already do.
- The audit lists an empty page only when it is linked with `[[ ]]`: a `#tag` page is often empty by design. Tags still count as links for orphans.
- Notifications are a per-device setting (meta store), like the timer settings. Permission is asked only when the setting is turned on.
- Event notifications fire for timed events (an event with a time, recurring ones included) `minutes before` the start, set in Settings (default 10). They fire only while the app is open; each event occurrence notifies once per tab.

## Depends on slices

- 10 Habits, 11 Timers, 06 Dates, events and calendar, 20 Timed events

## Demo (acceptance test)

1. With seeded data, `/review week` shows the correct counts for tasks done, habit completion and the top tags.
2. `/audit` lists a seeded orphan page and a link to an empty page.
3. Turn notifications on. A one-minute `/pomo` raises a notification. Opening the app shows a summary of what is due today.
4. With "Notify before events" at 10 minutes, an event 10 minutes from now raises a notification.

Automated by issue 06. Run on the deployed site by issue 07.
