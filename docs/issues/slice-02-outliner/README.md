# Slice 02 — Outliner

Today's page behaves like a Logseq outline. Spec: [slices.md §02](../../slices.md#02--outliner), [SPEC.md](../../SPEC.md) §7.3, §8.3, §8.10, §11.

## Issues

- 01-nested-outline
- 02-move-with-keys (needs 01)
- 03-delete-subtree (needs 01)
- 04-drag-handle (needs 01)
- 05-undo-redo (needs 02, 03)
- 06-multiline-and-markdown
- 07-gutter-time
- 08-earlier-days-scroll (needs 01)
- 09-e2e-demo (needs 01–08)
- 10-deploy-and-verify (HITL, needs 09)

## Depends on slices

- 01 Walking skeleton

## Demo (acceptance test)

1. Build a 3-level outline. Indent, outdent and move blocks. Drag one block under another parent.
2. Delete a parent and check that its children are gone. Undo, and they are back. Redo.
3. Write a multi-line block containing `**bold**` and check that it renders bold.
4. Reload. The structure is the same.
5. Write on yesterday's page using a fixed system date in Playwright. Scroll down from today and check that yesterday shows.

Automated by issue 09 (`npm run e2e`). Run on the deployed site by issue 10.
