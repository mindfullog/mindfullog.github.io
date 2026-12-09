# 01 — Export tree

Type: AFK
**Status:** DONE

## Parent

Slice 04 README. Reference: SPEC §9.1, §9.2 (validation).

## What to build

A pure module that turns live records into the §9.1 file tree, and parses such a tree back into records, with no IndexedDB or DOM.

- `exportTree(records, { device, exportedAt })` → `{ path: string }` map: `manifest.json`, one outline markdown file per page (journal, month, future, named), frontmatter plus one `- ` line per block with its `mfl` envelope comment (sorted keys), children indented 2 spaces, continuation lines 2 more.
- Tombstones are skipped; a journal/month/future page with no live blocks is skipped; a named page is always written.
- Frontmatter also carries the page's `createdAt` so a round trip is lossless (small addition to §9.1).
- `importTree(files)` → `{ records, errors }`: checks `manifest.format == 1`, every page parses, every block line has a valid `mfl` comment, every record passes `validate`. Errors name the file and line.

## Acceptance criteria

- [x] `importTree(exportTree(x))` gives back every live record unchanged (unit test, nested, multi-line, unicode, markdown in text).
- [x] Blocks appear in `order` within each parent; deleting a block changes only its line.
- [x] Bad manifest, bad frontmatter, missing or broken `mfl` comment, bad indentation each give an error.
- [x] `npm test` passes.

## Blocked by

None - can start immediately.
