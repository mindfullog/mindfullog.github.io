# 05 — Overlay links to Help

Type: AFK
**Status:** DONE

## Parent

Slice 23 README.

## What to build

Each registry entry names the Help section that explains it (`n e` → `signifiers`, `n f` → `timers`, `g c` → `future-calendar-habits`, editor keys → `shortcuts`, and so on). In the `?` overlay every row is a link that closes the overlay and opens Help at that section.

## Acceptance criteria

- [x] Every registry entry has a Help section, checked by a unit test that also checks the section exists.
- [x] Clicking a row in the `?` overlay opens `#/help/<section>` with the section in view.
- [x] Rows stay reachable by keyboard.

## Blocked by

- 02-sections-writing
- 03-sections-views
- 04-sections-review-and-sync
