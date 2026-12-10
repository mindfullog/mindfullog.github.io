# Calendar columns collapse after switching screens

Type: AFK
**Status:** DONE

## What to build

Switching between Journal and Calendar several times from the sidebar leaves the week and month views with every column collapsed to zero width: the day headers are drawn on top of each other at the left. Clicking Day, Week or Month lays it out again.

Root cause: on each visit the calendar screen calls `updateSize` and refetches its events after one `$nextTick`, assuming the screen is visible by then. Coming from a focused Journal block, the grid still measures 0px at that point, so FullCalendar lays itself out at zero width and keeps that layout. A view button fixes it because it renders again while the grid is visible.

Fix: the calendar lays itself out again whenever its grid changes size (a `ResizeObserver` on the grid), so the layout always follows the size the grid has when it shows.

## Acceptance criteria

- [x] `e2e/calendar-switch.spec.js`: after six Journal ↔ Calendar switches from the sidebar, the 7 week and month columns are each wider than 20px (failed 5/5 before the fix, passes 5/5 after).
- [x] The whole e2e suite passes.

## Blocked by

None - can start immediately.
