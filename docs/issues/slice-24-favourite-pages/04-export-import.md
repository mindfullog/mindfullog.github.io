# 04 — Export and import favourites

Type: AFK
**Status:** TODO

## Parent

Slice 24 README.

## What to build

Export writes live favourites to `meta/favourites.json`, in the same shape as the routine-check files, and adds `favourite` to the manifest `counts`. Import reads them back.

## Acceptance criteria

- [ ] Export then import of a node with favourites restores them unchanged.
- [ ] No file and no count when there are no favourites.
- [ ] A malformed favourites file reports an error with path, like other meta files.
- [ ] Round-trip unit test; `npm test` passes.

## Blocked by

- 01-favourite-record-and-star
