# 03 — Persistent storage

Type: AFK
**Status:** TODO

## Parent

Slice 17 README.

## What to build

When the app opens, it requests `navigator.storage.persist()` once (unless storage is already persisted). Settings, Data shows "Storage: kept" or "Storage: may be cleared by the browser — install the app to keep it".

## Acceptance criteria

- [ ] `persist()` is requested on open when `persisted()` is false; failure or a missing API is ignored.
- [ ] Settings shows the current storage state.

## Blocked by

None - can start immediately.
