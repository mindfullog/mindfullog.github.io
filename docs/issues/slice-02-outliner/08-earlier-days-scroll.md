# 08 — Earlier days by infinite scroll

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §8.1 (Journal: "Earlier days load as you scroll down").

## What to build

The Journal screen shows today's page first, then earlier journal pages below it, newest first, each with its own date heading and its own outline. Scrolling near the bottom loads the next batch of earlier days. Only days that have a page record with at least one live block are shown; empty days are skipped. Every shown day is editable with the same editor (all keys from 01–07 work there). Starting a page still only creates today's page record.

Needs a store query for journal pages before a date (by id or kind), using the existing `records` store without a schema change. Choosing which day keys to load next is a pure helper with unit tests. Load with an `IntersectionObserver` sentinel.

## Acceptance criteria

- [x] With a fixed system date, a block written on yesterday's page shows below today after scrolling.
- [x] Editing a block on an earlier day saves to that day's page.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-nested-outline
