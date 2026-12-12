# Slice 24 — Favourite pages

Mark any page as a favourite; favourites show in a section at the top of the Pages tab. Spec: [slices.md §24](../../slices.md#24--favourite-pages).

## Issues

- 01-favourite-record-and-star
- 02-pages-favourites-section (needs 01)
- 03-rename-moves-favourite (needs 01)
- 04-export-import (needs 01)
- 05-palette-and-shortcut (needs 01)
- 06-help-and-spec (needs 02–05)
- 07-e2e-demo (needs 02, 05)
- 08-deploy-and-verify (needs 06, 07) — HITL

## Decision

Favourite state is its own record type, `favourite`, id `favourite:<pageId>`, data `{ pageId, at }`; unstarring writes a tombstone. It is not a page property (visible, editable text) and not a field on the page record (starring would bump the page's HLC and reorder "recent"). Per-record LWW (ADR 0003) resolves concurrent star/unstar. A favourite whose page is missing is filtered out on read; nothing cleans it up, so it reappears if the page arrives later. All page kinds can be favourites. Starring a page with no page record creates both together.

Pages tab: a Favourites section at the top, sorted by raw title (`localeCompare`, `numeric: true`, `sensitivity: 'base'`), so dates sort chronologically and namespaces group. Favourites are left out of the recent list. The section is hidden when empty and while a search query is typed; search shows one flat list with a star marker on favourites.

Toggles: a star button in the page header (`aria-pressed`), a `/favourite` palette command on the page screen, and a new `p·` (Page) branch with `p s`, active only on the page screen (not the Journal feed) and through the in-editor leader. British spelling in UI and code.

## Depends on slices

- 05 Pages and links
- 21 Keyboard shortcuts, 22 In-editor shortcut leader

## Demo (acceptance test)

1. Open page `reading/books`. Click the star in the header. Go to Pages. Favourites shows `reading/books` at the top; it is not in the list below.
2. Star `2026-12-01` too. Favourites lists `2026-12-01` before `reading/books`.
3. Type `books` in search. The Favourites section is hidden; the result has a star marker.
4. Open `reading/books`, press `p s`. The star clears. Pages shows only `2026-12-01` under Favourites.
5. Star `ideas`, rename it to `ideas/2027`. Favourites shows `ideas/2027`; `ideas` is gone.
6. On a second paired device the favourites match.
