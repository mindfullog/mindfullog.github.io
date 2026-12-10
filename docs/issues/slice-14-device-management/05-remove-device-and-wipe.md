# 05 — Remove device and remote wipe

Type: AFK
**Status:** TODO

## Parent

Slice 14 README. Reference: SPEC §6.5.

## What to build

**Remove device** on each other device's row. It sets `revokedAt` on the device record, sends a signed `wipe` to the target if it is connected, then rotates the key without sending it to the target. The old-room listener sends `wipe` instead of `rotated` to a revoked device. A node that receives a valid `wipe` for its own deviceId deletes the IndexedDB database, service worker caches and localStorage and shows "This device was removed from the account." The Devices page states that remote wipe is best effort.

## Acceptance criteria

- [ ] Removing an online device wipes it and it shows the removed message.
- [ ] Removing an offline device wipes it when it next opens while another node is online.
- [ ] A wipe aimed at another device, or with a bad signature, is ignored.
- [ ] Best-effort wording shown on the Devices page.
- [ ] Playwright test.

## Blocked by

- 03-rotate-key
- 04-old-room-listener
