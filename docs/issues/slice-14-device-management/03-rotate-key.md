# 03 — Rotate key

Type: AFK
**Status:** TODO

## Parent

Slice 14 README. Reference: SPEC §6.4.

## What to build

**Rotate key** on the Devices page. The node makes a new account key at `epoch + 1`, moves the old one to `oldKeys`, sends a signed `rotate { epoch, accountKey, revoked }` to every connected peer whose device is not revoked, then leaves the room and joins the new one. A peer that verifies the command stores the new key the same way and switches room. The UI lists the devices that did not get the new key.

## Acceptance criteria

- [ ] After rotation both online nodes are at the new epoch, in the new room, and still sync.
- [ ] A rotate with a bad signature, from a revoked device, or not newer than the current epoch is ignored.
- [ ] The UI names devices that did not receive the key.
- [ ] Playwright test with two profiles.

## Blocked by

- 01-signed-commands
- 02-devices-page
