# 03 — Rename moves the favourite

Type: AFK
**Status:** DONE

## Parent

Slice 24 README.

## What to build

Renaming a starred named page tombstones `favourite:<oldPageId>` and creates `favourite:<newPageId>` with the same `at`, in the same write batch as the rename.

## Acceptance criteria

- [x] After rename the page is still starred under its new title; the old favourite is a tombstone.
- [x] Both writes are in the rename batch.
- [x] Renaming an unstarred page writes no favourite records.
- [x] Unit test; `npm test` passes.

## Blocked by

- 01-favourite-record-and-star
