# 03 — Future Log screen

Type: AFK
**Status:** DONE

## Parent

Slice 07 README. Reference: SPEC §8.1 (Future Log), §8.4.

## What to build

A Future screen (bottom bar "Future", `#/future` and `#/future/YYYY`) for one year, with previous and next year. It shows 12 month sections, then "this year, no month".

- A month section lists, editable in place, the blocks dated in that month (month or day precision) that are `<` blocks or dated in a later month than the current one.
- "This year, no month" lists the same for year-precision dates, and holds the outline of the page `future/YYYY`, where new blocks can be typed.

## Acceptance criteria

- [x] Unit test: a `futureLog(blocks, pages, year, today)` view groups blocks into 12 months plus "no month".
- [x] `< 2027 Mar call bank` typed on today's page shows under March on the 2027 Future Log.
- [x] A block typed under "this year, no month" is stored on `future/2027`.
- [x] Works at 390px width.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 02-month-and-future-pages
