# 07 — Pairing

Type: AFK
**Status:** DONE

## Parent

Slice 13 README. Reference: SPEC §6.1, §6.2, ADR 0002.

## What to build

On an existing node, **Add device** shows a fresh code with a 5-minute countdown and joins the pairing room. On a new node (vault open, no account), **Pair with a device** takes the code and a device name and joins the pairing room. On connect both sides build the transcript from the two DTLS fingerprints, exchange `{ role, nonce, mac }` and verify. N sends its device record; E sends the key bundle encrypted under `Kenc` and stores N's device record. Both leave and join the sync room, and a full digest sync follows. E accepts only the first peer; any failure, second peer or expiry destroys the code and shows "Pairing failed: start again".

## Acceptance criteria

- [x] Right code: N gets the account and all of E's pages.
- [x] Wrong code: N fails ("No device found with this code"). E never sees the attempt (different room) and keeps the code until use, failure or expiry (SPEC §6.2.4, decided 2026-12-10). A failed attempt in E's room (bad MAC) destroys the code.
- [x] Expired code: E stops listening after 5 minutes; N fails.
- [x] The key bundle is never sent unencrypted, and MACs are compared with `crypto.subtle.verify`.

## Blocked by

- 01, 02, 03, 04
