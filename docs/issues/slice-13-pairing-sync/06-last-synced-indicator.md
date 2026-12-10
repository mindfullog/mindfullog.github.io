# 06 — Last synced indicator

Type: AFK
**Status:** TODO

## Parent

Slice 13 README. Reference: SPEC §7.4, ADR 0001.

## What to build

Each node stores, in `meta`, the last time it exchanged records with each peer device. The top bar shows "Synced with <device name> <relative time>" for the most recent one, or "Not synced yet".

## Acceptance criteria

- [ ] A node that has never synced shows "Not synced yet".
- [ ] After a sync, it shows the peer's device name and a relative time; it updates while peers stay connected.

## Blocked by

- 04
