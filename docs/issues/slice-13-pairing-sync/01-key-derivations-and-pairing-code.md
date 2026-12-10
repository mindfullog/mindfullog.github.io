# 01 — Key derivations and pairing code

Type: AFK
**Status:** TODO

## Parent

Slice 13 README. Reference: SPEC §6, §6.1, §11.

## What to build

Pure functions: HKDF-SHA256 room ID (16 bytes hex) and room password (32 bytes base64url) from the account key and epoch; from a pairing code, the pairing room ID, room password, `Kmac` and `Kenc`; the pairing MAC over `role|nonce|transcript` (verify with `crypto.subtle.verify`); AES-GCM encrypt/decrypt of the key bundle under `Kenc`. A `pairing-code.js` that generates 10 random bytes as Crockford base32 `XXXX-XXXX-XXXX-XXXX` and parses ignoring case, hyphens and spaces, mapping O→0 and I/L→1.

## Acceptance criteria

- [ ] Same key and epoch give the same room ID and password; another epoch gives different ones.
- [ ] Code format/parse round-trips; lookalike letters and lower case parse to the same code; bad length or characters are rejected.
- [ ] MAC verifies for the right code and transcript and fails for a different code, role or transcript.
- [ ] Key bundle encrypt/decrypt round-trips; a wrong code fails.
- [ ] `node --test` covers all of the above.

## Blocked by

None - can start immediately.
