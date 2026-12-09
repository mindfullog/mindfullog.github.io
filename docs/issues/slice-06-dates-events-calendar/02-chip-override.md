# 02 — Chip override and removal

Type: AFK
**Status:** TODO

## Parent

Slice 06 README. Reference: SPEC §7.2 (`dateOverride`), §8.2 (chip).

## What to build

Clicking the chip lets the user set a different date or remove it. The choice is stored as `dateOverride` and survives reload. Editing the date phrase in the text clears the override.

## Acceptance criteria

- [ ] Unit test: override is cleared when the phrase changes and kept when other text changes.
- [ ] `. march planning`: remove the chip; the block has no date and stays undated after reload.
- [ ] Correcting the date moves the block to the corrected day's Scheduled here (after 03) and the Tasks group (after 04).
- [ ] Undo covers the override change.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-dates-and-chip
