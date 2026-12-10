# 02 — First-run setup and encryption at rest

Type: AFK
**Status:** DONE

## Parent

Slice 12 README. Reference: SPEC §4.3, §5.1, §5.2.

## What to build

The database gains `vault` and `session` stores. A node without a vault shows a setup screen: passphrase (12+ characters), confirmation, a strength hint and a warning that a forgotten passphrase means resetting the node. Finishing setup stores the wrapped DEK, opens a session and, in the same transaction, replaces every plaintext record with `{ id, type, hlc, iv, ct }`. From then on every record write is encrypted and every read decrypted, so all screens, search and export work unchanged.

## Acceptance criteria

- [x] A fresh node shows the setup screen, not the journal; a short or mismatched passphrase is refused with a message.
- [x] After setup on a node with data, every record in IndexedDB has `iv` and `ct` and no `data`; the pages still show.
- [x] New edits are stored encrypted. Export still produces plaintext markdown; import stores encrypted records.
- [x] Reload with an active session opens the app with no prompt.

## Blocked by

- 01-crypto-module
