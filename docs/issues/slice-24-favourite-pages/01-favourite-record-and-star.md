# 01 — Favourite record and header star

Type: AFK
**Status:** TODO

## Parent

Slice 24 README.

## What to build

The `favourite` record type (id `favourite:<pageId>`, data `{ pageId, at }`), validated like other records and synced. A star button in the page header, next to Rename, for every page kind: filled with `aria-pressed="true"` when starred, outline otherwise. Clicking toggles: star writes a live record (creating the page record too if it doesn't exist), unstar writes a tombstone. Add the star icon to the SVG sprite. Update SPEC §7.1 and §7.2 with the new type.

## Acceptance criteria

- [ ] Starring a page shows the filled star; reload keeps it.
- [ ] Unstarring writes a tombstone; re-starring revives the same id.
- [ ] Starring a page with no page record creates the page record and the favourite in one write.
- [ ] Starring does not change the page's position in `recentPages`.
- [ ] A favourite syncs to a paired device (LWW).
- [ ] Unit tests for validation and toggle; `npm test` passes.

## Blocked by

None - can start immediately.
