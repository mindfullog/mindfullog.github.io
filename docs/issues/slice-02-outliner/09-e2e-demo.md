# 09 — Automated demo (Playwright)

Type: AFK
**Status:** DONE

## Parent

Slice 02 README (Demo). Reference: SPEC §12, slices.md Rules.

## What to build

`e2e/slice-02.spec.js` automating the slice 02 demo in both Playwright projects (desktop and 390px), using the shared helpers in `e2e/helpers.js`:

1. Build a 3-level outline. Indent, outdent and move blocks (Alt-↑/↓). Drag one block under another parent.
2. Delete a parent; its children are gone. Undo: they are back. Redo.
3. Write a multi-line block with `**bold**`; it renders as `<strong>`.
4. Reload. The structure is the same.
5. With a fixed system date (`page.clock`), write on yesterday's page, then on today's; scroll down from today and yesterday shows.

Add a slice 02 section to `docs/manual-tests.md`: the deployed-site run of the demo on desktop and a phone (issue 10), including drag by touch.

## Acceptance criteria

- [x] `npm run e2e` passes in both projects.
- [x] `docs/manual-tests.md` has the slice 02 checklist.

## Blocked by

- 01-nested-outline
- 02-move-with-keys
- 03-delete-subtree
- 04-drag-handle
- 05-undo-redo
- 06-multiline-and-markdown
- 07-gutter-time
- 08-earlier-days-scroll
