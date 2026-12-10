# 01 — Crypto module

Type: AFK
**Status:** DONE

## Parent

Slice 12 README. Reference: SPEC §5.1, §4.3.

## What to build

A pure `crypto.js`: derive a KEK with PBKDF2-SHA256 (600 000 iterations, 16-byte salt), create a DEK (AES-GCM-256), wrap and unwrap it with AES-KW, and encrypt and decrypt a record's `{ base, deleted, data }` with AES-GCM and a fresh 12-byte IV.

## Acceptance criteria

- [x] Wrap then unwrap with the same passphrase gives a key that decrypts what the original encrypted.
- [x] Unwrapping with a wrong passphrase fails.
- [x] Two encryptions of the same record give different IVs and ciphertexts; decrypt round-trips.
- [x] `node --test` covers all of the above.

## Blocked by

None - can start immediately.
