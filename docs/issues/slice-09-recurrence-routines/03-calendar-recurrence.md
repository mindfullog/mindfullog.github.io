# 03 — Recurring events and routines in the Calendar

Type: AFK
**Status:** DONE

## Parent

Slice 09 README. Reference: SPEC §8.4 (Recurring events, Routines), §8.1 (Calendar).

## What to build

`calendarEvents` takes the visible range and expands `o every …` blocks with `recurrence.js` into one event per occurrence inside it. Routines (`o every day HH:MM`) show at their time each day. Recurring events are never copied into records. Clicking an occurrence opens the page the block is on.

## Acceptance criteria

- [x] Unit tests: a monthly event expands to each 14th in a 3-month range; a routine expands to every day at its time.
- [x] Month and week views show the occurrences.
- [x] `npm test` passes.

## Blocked by

- 01-recurrence-grammar
