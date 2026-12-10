# 05 — Change passphrase

Type: AFK
**Status:** DONE

## Parent

Slice 12 README. Reference: SPEC §5.3.

## What to build

Settings gains Change passphrase: current passphrase, new passphrase (12+), confirmation. The DEK is wrapped again under a new salt; records are not re-encrypted.

## Acceptance criteria

- [x] A wrong current passphrase is refused.
- [x] After a change, the old passphrase is rejected at the lock screen and the new one unlocks.
- [x] Records are untouched (same `iv` and `ct`).

## Blocked by

- 02-first-run-setup-and-encryption
