# 05 — Calendar screen

Type: AFK
**Status:** DONE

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

- [x] Unit test for the events view: timed vs all-day, undated `o` uses its page's day, non-events excluded, deleted blocks excluded.
- [x] Week view shows `o fri 14:30 dentist` in the 14:30 slot; an untimed event in the all-day row.
- [x] Month view with 5 events on a day shows "+N more".
- [x] At 390px the Calendar opens in day view.
- [x] `npm test` and `npm run e2e` pass; the app works offline after first load.

## Blocked by

- 01-dates-and-chip

## Notes

- FullCalendar 6.1.20 standard bundle, `vendor/fullcalendar.global.min.js`, loaded by `<script defer>`; steps and SHA-256 in `vendor/VERSIONS.md`.
- An event dated to a month or a year (`o 2027 Mar conference`) is left out: the calendar has no day to show it on. An undated or time-only `o` is on its journal page's day; on any other page it is left out. `dateOverride: false` on an event puts it on its page day.
- Relative dates (`fri`) resolve against today, as the chip does, not against the page's day.
- Phone means under 600px wide. Month view lists 3 events per day, then "+N more".
- A click opens `#/journal/<event day>`; a future day has no page section until ticket 02 (Scheduled here).
