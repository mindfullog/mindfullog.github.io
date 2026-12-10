# 02 — Devices page

Type: AFK
**Status:** TODO

## Parent

Slice 14 README. Reference: SPEC §6.3.

## What to build

A **Devices** page (reachable from Settings and the palette) listing every device record: name, added date, last synced with this node, revoked state, and "this device" marker. The user can rename a device; the rename syncs like any record.

## Acceptance criteria

- [ ] Devices page lists this device and paired devices with name, added date, last synced, revoked.
- [ ] Renaming a device saves a new record version and syncs to the peer.
- [ ] Playwright test covers list and rename.

## Blocked by

None - can start immediately.
