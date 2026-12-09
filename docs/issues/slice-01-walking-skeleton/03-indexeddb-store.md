# 03 — IndexedDB store (unencrypted)

Type: AFK
**Status:** TODO

## Parent

Slice 01 README. Reference: SPEC §4.3, §7.1. Encryption (the `vault`, `session`, `account` stores and `iv`/`ct`) arrives in slice 12; this issue stores the plaintext envelope.

## What to build

`src/store.js`:
- Opens database `mindfullog`, version 1, with object stores `records` (keyPath `id`, index on `type`) and `meta` (out-of-line keys).
- `putRecord(record)` validates (records.js) and writes the full envelope `{ id, type, hlc, base, deleted, data }`.
- `getRecord(id)`, `allRecords(type?)`, `blocksOfPage(pageId)` (non-deleted).
- `getMeta(key)`, `setMeta(key, value)`. The node's `deviceId` (16 random bytes, hex) is created on first open and kept in `meta`, so the HLC clock has a stable device ID.
- Requests `navigator.storage.persist()` once on open (ignore the result for now).

Tests: the store touches IndexedDB, so it is covered by the Playwright demo (issue 06), not `node --test`. Keep logic that can be pure in `records.js`.

## Acceptance criteria

- [ ] Records written survive a reload (checked by issue 06).
- [ ] DevTools shows the `records` and `meta` stores with the plaintext envelope.
- [ ] Deleted records are stored as tombstones, not removed.

## Blocked by

- 02-hlc-and-records
