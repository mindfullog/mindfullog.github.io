# 02 — HLC and record envelope

Type: AFK
**Status:** TODO

## Parent

Slice 01 README. Reference: SPEC §4.2 (`hlc.js`, `records.js`), §7.1, §7.2, §12; ADR 0003.

## What to build

Two pure modules with `node --test` tests, built test-first.

`src/hlc.js`:
- HLC string format `'<wallMs 13 digits>-<counter 4 digits>-<deviceId>'`; string comparison equals HLC order.
- `createClock(deviceId, now = Date.now)` returning `{ tick(), receive(remoteHlc) }` with standard HLC send and receive rules (monotonic even when the wall clock goes backwards).
- `compare(a, b)`, `parse(hlc)`, `format({ wallMs, counter, deviceId })`.

`src/records.js` (only what slice 01 needs):
- `ulid(now, random)`: 26-char Crockford ULID, injectable time and randomness for tests.
- `normaliseTitle(title)`: lower case, whitespace collapsed and trimmed.
- `pageId(title)`: `'page:' + normaliseTitle(title)`.
- `journalTitle(date)`: local `YYYY-MM-DD`.
- `newPage({ title, kind, createdAt }, hlc)` and `newBlock({ pageId, parentId, order, text, createdAt }, hlc)` returning the full envelope `{ id, type, hlc, base: null, deleted: false, data }`.
- `editRecord(record, dataPatch, hlc)`: new version with `base = record.hlc`.
- `deleteRecord(record, hlc)`: tombstone, `deleted: true`, `data: {}`, `base = record.hlc`.
- `validate(record)`: throws on an invalid envelope or missing required data fields for `page` and `block`.

`order` for slice 01 is a simple sortable string; full fractional indexing is slice 02. Provide `orderBetween(a, b)` that returns a string sorting strictly between `a` and `b` (either may be null), good enough for appending and inserting after a block. Keep it in `records.js` for now; slice 02 moves it to `outline.js`.

## Acceptance criteria

- [ ] Tests cover HLC ordering, tick monotonicity with a stalled or backwards clock, receive from a remote ahead and behind, counter overflow rule (wall moves on).
- [ ] Tests cover ULID format and sort order, title normalisation, page IDs, edit and delete setting `base`, validation failures, `orderBetween` ordering across repeated inserts.
- [ ] No DOM, storage or network access in either module.

## Blocked by

- 01-repo-scaffold
