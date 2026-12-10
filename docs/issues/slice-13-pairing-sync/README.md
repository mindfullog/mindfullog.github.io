# Slice 13 — Pairing and sync

Two computers share one journal. Spec: [slices.md §13](../../slices.md#13--pairing-and-sync), [SPEC.md](../../SPEC.md) §6–6.2, §7.3–7.5, §9.2. ADRs 0001–0003.

## Issues

- 01-key-derivations-and-pairing-code
- 02-vendor-trystero-and-relay-setting
- 03-create-account (needs 01)
- 04-sync-room (needs 02, 03)
- 05-tab-leader (needs 04)
- 06-last-synced-indicator (needs 04)
- 07-pairing (needs 01, 02, 03, 04)
- 08-e2e-demo (needs 01–07)
- 09-deploy-and-verify (needs 08)

## Decisions

- SPEC §13 open items, checked against tacitwebapp's pinned Trystero 0.26.0: the relay option is `relayConfig: { urls }`; `room.getPeers()` returns `{ peerId: RTCPeerConnection }`, so the DTLS fingerprints come from `localDescription.sdp` and `remoteDescription.sdp`.
- Trystero and nostr-tools are copied from tacitwebapp's `vendor/` (same pinned builds and hashes).
- The account key, epoch and device secret live in the `account` store, each value encrypted with the DEK. The device signing key (nostr-tools secp256k1) is created with the account; its public key goes on the device record. Rotate and wipe (slice 14) use it.
- A node with a vault and no account shows **Create account** / **Pair with a device** / **Import an export** after unlocking, instead of the app. This includes nodes that already hold data from earlier slices: they create an account once. Import creates the account at epoch 0, then imports (§9.2).
- Remote records go through the same merge as import (`merge.js`); one shared `applyRemote(records)` writes the winners and conflict blocks and shows them on every screen.

## Depends on slices

- 12 Vault

## Demo (acceptance test)

1. Profile A: create an account. Profile B: pair using A's code. B gets all of A's pages.
2. Type on A. It appears on B within seconds.
3. Take both offline. Edit different blocks on each, and the same block on both. Bring them back online. They converge, with one conflict block on both.
4. A wrong code fails on the new node. A used code can't be used again. An expired code fails.
5. Open two tabs on A. Only one tab joins the room. An edit in the other tab still reaches B.
6. A third profile imports A's export: it becomes a new, separate account.

Automated by issue 08: two Playwright contexts signalling through a small local Nostr relay (NIP-01 subset, in `scripts/`) set via the Relays setting. Run on the deployed site by issue 09.
