# 01 — Recurrence grammar and `recurrence.js`

Type: AFK
**Status:** DONE

## Parent

Slice 09 README. Reference: SPEC §8.2 (Recurrence), §3 module table (`recurrence.js`).

## What to build

Read `every <recur>` right after the signifier: `Nd`, `Nw`, `day HH:MM` (a routine), `month DD`, `year MM-DD`. The date phrase and time are read after the `every …` part, so `. every 1w weekly review` has no date and `. every 1w fri review` starts on Friday. A pure `recurrence.js` gives the next occurrence after a date, and the occurrences of a rule inside a date range (anchored on the block's date, or the day it was written when it has none). `month 31` falls on the last day of shorter months.

## Acceptance criteria

- [x] Unit tests: each rule form parses; bad forms (`every 0d`, `every month 32`, `every year 13-01`) are not recurrence.
- [x] Unit tests: next occurrence and range expansion for every form, including month-end and leap day.
- [x] A recurring block's date phrase after `every …` still gives its chip; `every` itself is never read as a date.
- [x] `npm test` passes.

## Blocked by

None - can start immediately.
