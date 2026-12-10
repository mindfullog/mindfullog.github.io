# Slice 14 — Device management

Remove a lost device. Spec: [slices.md §14](../../slices.md#14--device-management), [SPEC.md](../../SPEC.md) §6.3–6.5. ADRs 0001–0002.

## Issues

- 01-signed-commands
- 02-devices-page
- 03-rotate-key (needs 01, 02)
- 04-old-room-listener (needs 03)
- 05-remove-device-and-wipe (needs 03, 04)
- 06-e2e-demo (needs 01–05)
- 07-deploy-and-verify (needs 06)

## Depends on slices

- 13 Pairing and sync

## Demo (acceptance test)

Three profiles A, B, C.

1. All three are paired. C goes offline.
2. On A, remove B while B is online. B is wiped and shows the removed message.
3. A and the other online nodes switch to the new room. C comes back online and is told to pair again. Its data is kept. C pairs again, and its offline edits merge.
4. Remove a device that is offline. It is wiped the next time it opens while A is online.
