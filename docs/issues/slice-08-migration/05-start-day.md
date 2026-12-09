# 05 — Start day

Type: AFK
**Status:** DONE

## Parent

Slice 08 README. Reference: SPEC §8.10 (Start day).

## What to build

On the first open of a day (today's page record does not exist yet):

- the page record for today is created (already the case);
- if the last journal day before today is in an earlier month and last month's page has open goals, a toast offers "Migrate goals", which opens the current month page;
- focus goes to an empty block at the end of today's page (one is added if the last block has text).

## Acceptance criteria

- [x] First open on the 1st of a month with open goals last month shows the offer; its action opens the month page.
- [x] No offer on later opens of the same day, or when last month has no open goals.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 04-monthly-panel
