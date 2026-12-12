# 02 — Favourites section on the Pages tab

Type: AFK
**Status:** TODO

## Parent

Slice 24 README.

## What to build

With an empty query, the Pages tab shows a Favourites section above the recent list: every live favourite whose page is live, sorted by raw title with `localeCompare(…, { numeric: true, sensitivity: 'base' })`. Favourites are left out of the recent list. The section is hidden when there are none. With a query, the section is hidden and the results are one flat list, favourites marked with a star. Orphan favourites (page missing or tombstoned) are filtered out on read.

## Acceptance criteria

- [ ] Favourites render at the top, alphabetically by raw title; dates sort chronologically.
- [ ] No page appears in both the section and the recent list.
- [ ] Section hidden when empty and while searching; search results star favourites.
- [ ] An orphan favourite is not shown and no write happens.
- [ ] Unit tests for the split, sort and orphan filter; `npm test` passes.

## Blocked by

- 01-favourite-record-and-star
