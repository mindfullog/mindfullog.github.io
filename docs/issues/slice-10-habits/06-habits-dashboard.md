# 06 — Habits dashboard

Type: AFK
**Status:** DONE

## Parent

Slice 10 README. Reference: SPEC §8.8 (Dashboard), §8.1 (Habits screen), §4.1 (Chart.js).

## What to build

Vendor Chart.js (an exact version, listed in `vendor/VERSIONS.md` and the service worker precache). The Habits screen (`#/habits`, reached from More) lists the habits with links to their pages and draws one chart for each habit using the series from 05. A day/week/month toggle changes the scale. The goal is drawn as a reference line. Current and best streaks are shown. The screen works at 390px width and offline.

## Acceptance criteria

- [x] After three `= water 250` entries today, today's bar is 750 and the goal line is at 2000.
- [x] The day, week and month toggle redraws the chart.
- [x] Streaks are shown for each habit.
- [x] Chart.js loads offline from the precache.

## Blocked by

- 05-habit-stats
