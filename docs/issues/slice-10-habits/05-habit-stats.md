# 05 — Habit stats

Type: AFK
**Status:** DONE

## Parent

Slice 10 README. Reference: SPEC §8.8 (Dashboard), §4.2 (`habits.js`).

## What to build

Pure functions in `habits.js` that turn entries into chart series. Each entry's value is its first param value, or the product of all its values (volume) when there are several params or `chart:: volume`. A boolean entry counts as 1. Day, week and month buckets sum the values per day, and the week and month buckets average over days, counting missing days as 0. Current and best streaks count consecutive days with an entry.

## Acceptance criteria

- [x] Unit tests: three `= water 250` entries on one day give 750 for that day; `60x10` gives 600.
- [x] Unit tests: week and month averages count missing days as 0.
- [x] Unit tests: current and best streak, including a gap and a streak that ends yesterday.
- [x] `npm test` passes.

## Blocked by

- 02-habit-entries
