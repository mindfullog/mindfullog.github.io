# Slice 12 — Vault

Data on disk is encrypted. Unlocking needs the passphrase only after logout or when the session expires. Spec: [slices.md §12](../../slices.md#12--vault), [SPEC.md](../../SPEC.md) §4.3, §5, §11.

## Issues

- 01-crypto-module
- 02-first-run-setup-and-encryption (needs 01)
- 03-lock-screen-and-log-out (needs 02)
- 04-idle-timeout (needs 03)
- 05-change-passphrase (needs 02)
- 06-reset-node (needs 02)
- 07-e2e-demo (needs 01–06)
- 08-deploy-and-verify (needs 07)

## Decisions

- Setup is forced: a node with no `vault` shows the passphrase setup screen before the app. On a node with plaintext records, finishing setup encrypts them in place, in one transaction. Slice 13 adds the Create account / Pair choice in front of it.
- Encryption lives in `store.js`. Every other module keeps reading and writing plain records; `store.js` encrypts on write and decrypts on read with the DEK from the `session` store.
- A locked or unset node does not start the app at all; unlocking reloads the page.

## Depends on slices

- 04 Export, import and CLI (export stays plaintext)

## Demo (acceptance test)

1. On a node that already has data from the earlier slices, set a passphrase. Every record is now ciphertext in DevTools, and the pages still show.
2. Reload. No prompt appears (the session is active).
3. Log out. The lock screen appears. A wrong passphrase is rejected. The right one unlocks.
4. Set the timeout to 1 hour and move the clock forward. The node is locked.
5. Change the passphrase, then unlock with the new one.
6. Reset node, with the typed confirmation. The node is empty.

Automated by issue 07. Run on the deployed site by issue 08.
