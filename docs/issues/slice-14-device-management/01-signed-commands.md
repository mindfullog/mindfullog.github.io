# 01 — Signed commands

Type: AFK
**Status:** TODO

## Parent

Slice 14 README. Reference: SPEC §6.4 step 3, §6.5.

## What to build

Pure functions to sign and verify the `rotate`, `wipe` and `rotated` commands with the device signing key (secp256k1 Schnorr from the vendored nostr-tools). A command carries the sender's deviceId, a type, a payload and a time. Verify checks the signature against the sender's public key in the device list and rejects revoked senders, unknown senders and tampered payloads.

## Acceptance criteria

- [ ] Sign then verify against the device list succeeds.
- [ ] A changed payload, a different signer, an unknown or revoked sender fails.
- [ ] `node --test` covers the above.

## Blocked by

None - can start immediately.
