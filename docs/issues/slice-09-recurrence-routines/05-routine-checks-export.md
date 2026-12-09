# 05 — Export and import routine checks

Type: AFK
**Status:** TODO

## Parent

Slice 09 README. Reference: SPEC §9.1 (`meta/routine-checks/<YYYY-MM>.json`).

## What to build

Export writes live routine checks to `meta/routine-checks/<YYYY-MM>.json`, one file per month of their date, records sorted by id with their envelope. Import reads them back, validates them and merges them like other records. The manifest counts them.

## Acceptance criteria

- [ ] Unit test: export → import round trip keeps every routine check unchanged.
- [ ] A malformed routine-check file fails the import with a message and writes nothing.
- [ ] `npm test` passes.

## Blocked by

- 04-routines-checklist
