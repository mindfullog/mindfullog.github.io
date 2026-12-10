# 02 — Vendor Trystero and relay setting

Type: AFK
**Status:** DONE

## Parent

Slice 13 README. Reference: SPEC §4.1, §6, §13.

## What to build

Copy Trystero 0.26.0 (Nostr strategy) and nostr-tools 2.10.4 builds from tacitwebapp into `vendor/`, record them in `VERSIONS.md`, and add them to the service worker precache. Settings gets a **Relays** field (one URL per line, kept in `meta`, never synced); empty means Trystero's defaults. A room-config helper builds `{ appId: 'mindfullog.github.io', password, relayConfig: { urls } }`.

## Acceptance criteria

- [x] Vendored files match the recorded SHA-256.
- [x] The relay setting persists across reload and is passed as `relayConfig.urls` only when non-empty.
- [x] The app still loads offline (precache test passes).

## Blocked by

None - can start immediately.
