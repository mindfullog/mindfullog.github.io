# 02 — Month and future pages

Type: AFK
**Status:** DONE

## Parent

Slice 07 README. Reference: SPEC §7.2 (page kinds), §8.4, §8.6.

## What to build

Month pages `YYYY-MM` and future pages `future/YYYY` open as pages, and their "Scheduled here" lists blocks of other pages dated on them: a month date on the month page, a year date on `future/YYYY`.

## Acceptance criteria

- [x] Unit test: `scheduledOn` with title `future/2027` returns blocks dated `2027`; with `2027-03` returns blocks dated `2027 Mar`.
- [x] Opening `#/page/2027-03` lists `< 2027 Mar call bank` under Scheduled here, editable in place.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-schedule-signifier
