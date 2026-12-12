# 03 — Reference dedupe

Type: AFK
**Status:** TODO

## Parent

Slice 25 README.

## What to build

In Linked references, a linking block whose ancestor on the same page also links the target page is not listed as a separate entry, because it already appears inside the ancestor's subtree. Only the topmost linking block of each chain is listed. Blocks that link different pages are not affected.

## Acceptance criteria

- [ ] Parent `#reading` with a child `#reading`: `reading` lists one reference, and the child is inside it.
- [ ] Parent `#reading` with a child `#books`: `books` still lists the child as its own reference.
- [ ] A deleted ancestor does not suppress its descendant.
- [ ] Unit tests for the dedupe rule. `npm test` passes.

## Blocked by

- 02-children-under-references
