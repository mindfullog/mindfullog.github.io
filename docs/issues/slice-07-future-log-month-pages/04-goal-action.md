# 04 — `/goal` action

Type: AFK
**Status:** DONE

## Parent

Slice 07 README. Reference: SPEC §8.6 (Monthly goals), §8.13.

## What to build

In the Cmd-K palette, a query `/goal <text>` offers "Add goal '<text>' to YYYY-MM". Choosing it adds `. <text>` as the last top-level block of the current month page and opens that page.

## Acceptance criteria

- [x] Unit test: `paletteItems` for `/goal read 2 books` gives the goal item for the current month.
- [x] Choosing it shows `• read 2 books` on the current month page, and it stays after a reload.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
