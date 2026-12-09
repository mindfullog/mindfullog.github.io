# 02 — Chip override and removal

Type: AFK
**Status:** PARTIAL — the correction is stored and shown on the chip, but moving the block to the corrected day's Scheduled here (03) and Tasks group (04) cannot be shown until those land

## Parent

Slice 06 README. Reference: SPEC §7.2 (`dateOverride`), §8.2 (chip).

## What to build

Clicking the chip lets the user set a different date or remove it. The choice is stored as `dateOverride` and survives reload. Editing the date phrase in the text clears the override.

## Acceptance criteria

- [x] Unit test: override is cleared when the phrase changes and kept when other text changes.
- [x] `. march planning`: remove the chip; the block has no date and stays undated after reload.
- [ ] Correcting the date moves the block to the corrected day's Scheduled here (after 03) and the Tasks group (after 04).
- [x] Undo covers the override change.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-dates-and-chip
