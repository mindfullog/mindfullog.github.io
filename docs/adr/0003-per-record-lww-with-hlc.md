# Per-record last-writer-wins with hybrid logical clocks; conflict blocks for concurrent text edits

Revised 2026-12-09 for the block model ([ADR 0004](0004-block-model-and-signifiers.md)). The first version kept conflict copies of whole notes and collections.

Data is stored as small records: one per block (every line the user writes), plus page, routine-check and device records. Each record carries an HLC (`wallMs-counter-deviceId`) and a `base`, the HLC of the version the edit started from. The higher HLC wins.

A **conflict block** is created when two versions of a block are concurrent (neither descends from the other) and their texts still differ once the signifier is stripped:
- the losing text becomes a sibling block, placed right after the winner, with a conflict badge;
- its ID is derived from the block ID and the losing HLC, so every node creates the same block.

Changes that only affect state (toggling a signifier), moves and indents use plain LWW. Deletions are tombstones, kept indefinitely.

Tree repair is deterministic and happens when the outline is displayed:
- a block whose parent is missing goes to the page root;
- in a cycle created by moves on different devices, the block with the lowest HLC goes to the page root.

## Considered options

- **CRDT (Yjs or Automerge) for text**. Rejected. There is one user, so truly concurrent edits of the same block are rare. A CRDT adds a large dependency, a history that keeps growing, and a binary format that does not export as readable text.
- **LWW per file or per page**. Rejected: edits made on an offline device would wipe out whole days of entries.
- **Plain LWW, with no conflict blocks**. Rejected. A multi-line block can hold real writing, and a sibling block is cheap to delete.

## Consequences

- Nodes must have roughly correct clocks. The HLC absorbs skew, but a node whose clock runs far ahead wins every conflict until real time catches up.
- Concurrent moves of the same block resolve as LWW on `parentId`/`order`, so the order among siblings can surprise the user, but no data is lost.
- Tombstones grow without limit. They are small, and pruning is deferred.
