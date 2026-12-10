# 04 — Sync room

Type: AFK
**Status:** DONE

## Parent

Slice 13 README. Reference: SPEC §7.3, §7.4.

## What to build

A node with an account joins the sync room for its epoch. On peer join it sends `hello { deviceId, epoch, digest }`; on `hello` it compares digests and sends `want [ids]` for records where the peer's HLC is higher or the record is missing; it answers `want` with `recs` in batches of 200. Every local write is broadcast as `recs`. Received records go through the merge rule (shared with import), move the clock forward, are written, and shown on every screen without moving focus.

## Acceptance criteria

- [x] Two nodes with the same account converge after joining, in both directions.
- [x] An edit on one node appears on the other within seconds.
- [x] Concurrent text edits of one block give the same conflict block on both nodes.
- [x] Records received are forwarded to other peers via normal broadcast.

## Blocked by

- 02, 03
