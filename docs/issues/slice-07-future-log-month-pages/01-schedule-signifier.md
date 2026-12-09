# 01 — `<` schedule signifier

Type: AFK
**Status:** DONE

## Parent

Slice 07 README. Reference: SPEC §8.2 (`<`), §8.5 (Scheduling).

## What to build

`<` is a signifier: shown as `‹`, offered as the `/schedule` alias. A date is required, so when a block becomes `<` (typed or through the alias) its date chip editor opens straight away. Dates of a month (`2027 Mar`, `2027-03`) or a year (`2027`) already parse; a `<` block uses them like any other block.

## Acceptance criteria

- [x] Unit tests: `parse('< 2027 Mar x')` gives signifier `<`; `withSignifier` to and from `<`; `/schedule` alias rewrites the prefix.
- [x] `< 2027 Mar call bank` shows `‹` and a chip for March 2027 when not focused.
- [x] Choosing `/schedule` on a block opens its date editor.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
