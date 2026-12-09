# 05 — Calendar screen

Type: AFK
**Status:** TODO

## Parent

Slice 06 README. Reference: SPEC §8.1 (Calendar), slices.md §06 (FullCalendar scope).

## What to build

A read-only Calendar screen, reachable from the nav and a `#/calendar` route, built on FullCalendar.

- FullCalendar MIT standard global build vendored and pinned, loaded with a script tag, precached by the service worker.
- A pure function in `views.js` turns event blocks into plain FullCalendar events (timed or all-day). No rrule plugin.
- Day and week views with an hour grid; month view with `dayMaxEvents` "+N more".
- Toolbar: Today, prev/next, view switcher, title.
- Clicking an event opens its day page.
- FullCalendar CSS variables themed to match Tailwind.
- Day view by default below phone width.

## Acceptance criteria

- [ ] Unit test for the events view: timed vs all-day, undated `o` uses its page's day, non-events excluded, deleted blocks excluded.
- [ ] Week view shows `o fri 14:30 dentist` in the 14:30 slot; an untimed event in the all-day row.
- [ ] Month view with 5 events on a day shows "+N more".
- [ ] At 390px the Calendar opens in day view.
- [ ] `npm test` and `npm run e2e` pass; the app works offline after first load.

## Blocked by

- 01-dates-and-chip
