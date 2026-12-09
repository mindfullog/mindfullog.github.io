# 05 — `/move <page>`

Type: AFK
**Status:** DONE

## Parent

Slice 05 README. Reference: SPEC §8.7, §8.13.

## What to build

A `/move` action in `/` autocomplete. After choosing it, page search (as in issue 03) picks the target; accepting moves the block and its children to the end of that page (creating the page if needed) and removes the `/move …` text. One undo step.

## Acceptance criteria

- [x] Unit test: the move computes the new `pageId`/`parentId`/`order` for the block and keeps children under it.
- [x] `/move reading/novels` on a nested block moves it with its children; it shows on that page after reload and no longer on today's.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 03-search-and-link-autocomplete
