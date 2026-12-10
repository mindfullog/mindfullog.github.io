# 02 — Link audit

Type: AFK
**Status:** TODO

## Parent

Slice 16 README.

## What to build

`/audit` in the palette opens an overlay listing orphan named pages (no links in or out), links to pages that have no blocks (with the page that links), and pairs of pages that share 2 or more `#tags` but do not link each other. Each entry links to its page.

## Acceptance criteria

- [ ] A pure `linkAudit(records)` gives `{ orphans, emptyLinks, suggestions }`. Journal, month and future pages are not orphans.
- [ ] The overlay lists all three, with an empty state for each.
- [ ] Unit tests; `npm test` passes.

## Blocked by

None - can start immediately.
