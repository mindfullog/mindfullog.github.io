# 04 — Routines checklist in today's header

Type: AFK
**Status:** DONE

## Parent

Slice 09 README. Reference: SPEC §8.4 (Routines), §8.10 (header section 3), §7 (`routine-check` record).

## What to build

Today's header lists every live routine block (`o every day HH:MM`) by time, as a checklist. Ticking one writes a `routine-check:<blockId>:<date>` record `{ blockId, date }`; unticking tombstones it. The list shows only when there is a routine. The next day every routine starts unticked.

## Acceptance criteria

- [x] Unit tests: listing routines in time order and their checked state for a date.
- [x] Tick survives a reload; on the next day (fixed clock) it is unticked.
- [x] Works at 390px.
- [x] `npm test` passes.

## Blocked by

- 01-recurrence-grammar
