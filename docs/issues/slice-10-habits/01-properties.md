# 01 — Properties

Type: AFK
**Status:** TODO

## Parent

Slice 10 README. Reference: SPEC §8.11 (Properties), §4.2 (`properties.js`), §7.2.

## What to build

A pure `properties.js` reads `key:: value` lines from a page's first top-level block and can write a value back. When that block is not focused, its property lines show as a small key/value table. Other lines in the block show as before.

## Acceptance criteria

- [ ] Unit tests: parse keys and values (trimmed, empty values allowed, a line without `:: ` is not a property); write a value back into a block's text.
- [ ] A page whose first block holds `type:: quantified` and `goal:: 2000` renders a table with those rows.
- [ ] Properties are read only from the first top-level block.
- [ ] `npm test` passes.

## Blocked by

None - can start immediately.
