# 01 — Nested outline

Type: AFK
**Status:** DONE

## Parent

Slice 02 README. Reference: SPEC §4.2 (`outline.js`), §7.2 (`parentId`, `order`), §7.3 (tree repair), §8.3 (Tab / Shift-Tab, no depth limit); GLOSSARY.

## What to build

Today's page shows blocks as a tree of any depth, edited with Tab and Shift-Tab, and the structure survives a reload.

- **`src/outline.js`** (pure, `node --test`): build the tree for a page from its block records (children sorted by `order`, ties by `id`), with deterministic **tree repair** that is never written back: a block whose parent is missing or deleted shows at the page root; in a cycle, the block with the lowest HLC shows at the root. Also the pure operations used by the editor, each returning the new `{ parentId, order }` for the affected block(s):
  - **indent**: becomes the last child of its previous sibling; no-op for the first sibling;
  - **outdent**: becomes the next sibling of its parent, placed straight after it; no-op at the root. Following siblings stay under the old parent.
  - a flattened visible order (depth-first) for focus movement.
- **Editor**: Tab indents and Shift-Tab outdents the focused block, keeping focus and caret. Enter on a block without children creates a new sibling directly after it; on a block with children it creates the block's new first child (Logseq behaviour). Backspace-on-empty focus goes to the previous visible block.
- **Rendering**: nested blocks are indented with a bullet per block and a guide line for each level; works at 390px (indent step small enough that depth 5 is still readable).
- **Writes**: a move or indent is an `editRecord` of `parentId`/`order` with a new HLC, saved like a text edit.

Keep `src/app.js` thin: the tree and every structural decision come from `outline.js`. Add `outline.js` to the service worker precache.

## Acceptance criteria

- [x] `outline.js` unit tests cover build order, indent, outdent, no-op edges, orphan repair and cycle repair.
- [x] Tab / Shift-Tab work by hand on desktop and at 390px; a 3-level outline survives a reload. (Verified by Playwright desktop and 390px projects, not by hand.)
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately (slice 01 code is on the branch).
