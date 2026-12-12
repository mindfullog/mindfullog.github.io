# 03 — Rename moves the favourite

Type: AFK
**Status:** TODO

## Parent

Slice 24 README.

## What to build

Renaming a starred named page tombstones `favourite:<oldPageId>` and creates `favourite:<newPageId>` with the same `at`, in the same write batch as the rename.

## Acceptance criteria

- [ ] After rename the page is still starred under its new title; the old favourite is a tombstone.
- [ ] Both writes are in the rename batch.
- [ ] Renaming an unstarred page writes no favourite records.
- [ ] Unit test; `npm test` passes.

## Blocked by

- 01-favourite-record-and-star
