# 06 — Reset node

Type: AFK
**Status:** DONE

## Parent

Slice 12 README. Reference: SPEC §5.3.

## What to build

Reset node, in Settings and on the lock screen, deletes the IndexedDB database after the user types `reset`. The node then shows the setup screen with no data.

## Acceptance criteria

- [x] The button stays disabled until `reset` is typed.
- [x] After reset, the setup screen shows; after a new setup the journal is empty.
- [x] Works from the lock screen without the passphrase.

## Blocked by

- 02-first-run-setup-and-encryption
