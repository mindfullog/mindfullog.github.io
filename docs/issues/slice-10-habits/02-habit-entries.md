# 02 — Habit entries

Type: AFK
**Status:** DONE

## Parent

Slice 10 README. Reference: SPEC §8.8, §8.2 (`=` signifier).

## What to build

`habits.js` reads the habit definition from the properties of a `habits/<name>` page (`type`, `params` as name and unit pairs, `goal`, `chart`). It parses `= <habit> [value]` entries: boolean, a single value, or values split by `x` and matched to the params in order. A rendered `=` block shows the habit name and its values. A name that matches no habit page shows a warning and a "Create habit" button. The button creates `habits/<name>` with a properties template.

## Acceptance criteria

- [x] Unit tests: `= read`, `= water 250`, `= workout 60x10`, bad values, and parsing params/goal from properties.
- [x] `= unknownhabit` shows a warning and a "Create habit" button. Clicking the button creates `habits/unknownhabit` and the warning goes away.
- [x] A known habit entry renders without a warning.
- [x] `npm test` passes.

## Blocked by

- 01-properties
