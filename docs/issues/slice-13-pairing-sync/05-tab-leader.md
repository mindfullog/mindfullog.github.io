# 05 — Tab leader

Type: AFK
**Status:** DONE

## Parent

Slice 13 README. Reference: SPEC §7.5.

## What to build

Only the tab holding the Web Lock `mindfullog-sync` runs the sync room (and pairing). Every tab posts `{ ids }` on BroadcastChannel `mindfullog` after writing; the leader broadcasts those records to peers, and other tabs reload and show them. Records the leader receives from peers are announced the same way so other tabs show them. When the leader closes, another tab takes the lock.

## Acceptance criteria

- [x] Two tabs on one node: only one joins the room.
- [x] An edit in the non-leader tab reaches the peer.
- [x] A record from the peer shows in both tabs.
- [x] Closing the leader tab makes the other tab join the room.

## Blocked by

- 04
