# 01 — Dates and chip

Type: AFK
**Status:** TODO

## Parent

Slice 06 README. Reference: SPEC §8.2 (Date, Time), §7.2 (`dateOverride`).

## What to build

A block whose text has a date phrase right after its signifier shows the resolved date as a chip when not focused.

- chrono-node vendored and pinned (English, `forwardDate: true`), as an ES module with no bare imports.
- Pure `dates.js`: given a block's text and a reference date, returns the date (day, month or year precision), the optional `HH:MM` time, and the span of the phrase. Chrono plus `YYYY`, `YYYY-MM`, `YYYY Mon`, `YYYY Mon DD`, `+Nd`, `+Nw`. A match counts only if it starts at the date position. A time counts after the date, or straight after `o`.
- A block's effective date respects `dateOverride` (ISO value, or `false` = no date).
- Unfocused blocks render the chip (date, plus time if any); the phrase is not shown twice. Raw text when focused.
- Blocks stay on the page they were typed on.

## Acceptance criteria

- [ ] Unit tests: each custom format, chrono phrases (`fri`, `march`, `tomorrow`), time after date and after `o`, match must start at date position, no date for plain notes, `dateOverride` wins.
- [ ] `o fri 14:30 dentist` shows a chip with next Friday's date and 14:30; the block stays on today's page.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
