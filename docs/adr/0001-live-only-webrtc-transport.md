# Sync is live WebRTC only; relays never store data

Nodes sync only while two of them are open at the same time, over Trystero WebRTC rooms that use Nostr relays for signaling only. There is no relay-stored mailbox and no server. The app is local-first, so every feature works offline, and sync catches up when nodes next meet.

## Considered options

- **Encrypted events stored on relays** (NIP-78 addressable, encrypted with the account key). This would give asynchronous sync, for example from a phone to a laptop that is closed. Rejected because:
  - Public relays drop data whenever they like, so they could not be relied on as storage anyway.
  - Diary content, even encrypted, would sit on third-party servers indefinitely.
  - The pairing code would no longer be the only gate. Anyone holding the account key could read relay history forever, even after a rotation.
- **Hybrid** (live, with a relay mailbox as a fallback). Rejected for the same reasons, and it would also mean two code paths.

## Consequences

- A capture on a phone stays on the phone until the phone and another node are both open. iOS suspends PWAs in the background, so the phone has to be in the foreground.
- Each node shows a "last synced with <device>" indicator, so data that has not spread yet is visible.
- The git export is the only durable store outside the nodes.
- The `mindfullog-commit` CLI cannot pull data by itself. It works from a zip that a node downloads.
