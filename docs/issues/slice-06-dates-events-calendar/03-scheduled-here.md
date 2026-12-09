# 03 — Scheduled here

Type: AFK
**Status:** DONE

## Parent

Slice 06 README. Reference: SPEC §8.1 (Page), §8.10 item 2.

## What to build

A day page lists the blocks from other pages dated that day under "Scheduled here", editable in place. Today's header shows the same section. An `o` event with no date is an event on its page's day.

## Acceptance criteria

- [x] Unit test for the pure view: blocks dated a day, from other pages, in a stable order; month/year-precision dates are not listed on a day.
- [x] `o fri 14:30 dentist` typed today appears under Scheduled here on Friday's page; editing it there updates the block.
- [x] Section hidden when empty. Phone width works.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-dates-and-chip
