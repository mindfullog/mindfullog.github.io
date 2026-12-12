# 01 — Help screen

Type: AFK
**Status:** DONE

## Parent

Slice 23 README.

## What to build

A Help screen at `#/help` with a sidebar item (and an entry in the phone navigation), a sticky table of contents listing the 11 sections of SPEC §8.16, and deep links: `#/help/<section>` opens Help scrolled to that section, Back and Forward move between sections, and a reload keeps the place. `g ?` opens Help (add it to the registry, so the overlay and tooltip pick it up).

This issue fills one section end to end, `shortcuts`, rendered from the slice 21 registry (and the slice 22 leader when present). The other sections are headings with a one-line placeholder until 02–04.

## Acceptance criteria

- [x] `#/help` shows Help; the sidebar item is marked current.
- [x] Every table-of-contents entry links to `#/help/<section>` and scrolls there; reload keeps it.
- [x] An unknown section id opens Help at the top.
- [x] `g ?` opens Help and is listed in the `?` overlay and the sidebar tooltip.
- [x] The shortcuts section lists every registry entry with no hand-written copy.
- [x] Unit tests for the `#/help/<section>` route; `npm test` passes.

## Blocked by

None - can start immediately (needs slice 21 done).
