# 03 — Lock screen and Log out

Type: AFK
**Status:** DONE

## Parent

Slice 12 README. Reference: SPEC §5.2.

## What to build

A Log out button, always visible in the top bar, deletes the session and reloads. With a vault but no valid session the lock screen shows instead of the app. The right passphrase opens a session and the app; a wrong one shows "Wrong passphrase" and stays locked. The lock screen links to Reset node for a forgotten passphrase.

## Acceptance criteria

- [x] Log out shows the lock screen; the `session` store is empty.
- [x] A wrong passphrase is rejected with a message.
- [x] The right passphrase unlocks and shows the journal with its data.

## Blocked by

- 02-first-run-setup-and-encryption
