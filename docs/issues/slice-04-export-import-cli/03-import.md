# 03 — Import

Type: AFK
**Status:** DONE

## Parent

Slice 04 README. Reference: SPEC §7.3, §9.2.

## What to build

"Import" in the Data section takes a zip, unzips it, and runs `importTree`. If there is any error, the list is shown and nothing is written. Otherwise:

- on an empty node, every record is written as-is (original HLC and base);
- on a node with data, each record is merged with the local one using the §7.3 rule (LWW by HLC, conflict block for concurrent text edits), in a pure, unit-tested `merge` function.

The node's clock moves forward past the imported HLCs. The open screen reloads its data.

## Acceptance criteria

- [x] Unit tests cover every branch of the merge rule, including deterministic conflict IDs.
- [x] Import into a fresh profile reproduces every page and block (order and nesting).
- [x] A corrupted zip shows an error list and writes nothing.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-export-tree
- 02-settings-and-export
