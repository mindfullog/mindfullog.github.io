# 04 — Old-room listener and pair again

Type: AFK
**Status:** TODO

## Parent

Slice 14 README. Reference: SPEC §6.4 step 4, §6.5 step 4.

## What to build

Every node also joins the sync rooms of all epochs in `oldKeys`. When a peer that is not revoked connects there, the node sends a signed `rotated`. The peer verifies it and shows "This account's key was rotated. Pair again to continue." It stops syncing but keeps its data. Pairing again on a node that already has an account replaces the account keys and keeps its device and records, so its offline edits merge.

## Acceptance criteria

- [ ] A node left behind at an old epoch is told to pair again when it opens while another node is online.
- [ ] Its data stays; after pairing again its offline edits reach the other node.
- [ ] Playwright test.

## Blocked by

- 03-rotate-key
