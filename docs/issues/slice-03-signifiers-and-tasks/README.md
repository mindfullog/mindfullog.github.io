# Slice 03 — Signifiers and tasks

Write rapid-log lines whose symbols decide what they are, and complete tasks. Spec: [slices.md §03](../../slices.md#03--signifiers-and-tasks), [SPEC.md](../../SPEC.md) §8.1, §8.2, §8.3, §8.5; [ADR 0004](../../adr/0004-block-model-and-signifiers.md).

## Issues

- 01-signifiers-and-glyphs
- 02-task-keys (needs 01)
- 03-autocomplete-and-aliases (needs 01)
- 04-complete-parent-toast (needs 02)
- 05-tasks-screen (needs 01)
- 06-tasks-edit-in-place (needs 02, 05)
- 07-e2e-demo (needs 01–06)
- 08-deploy-and-verify (HITL, needs 07)

## Depends on slices

- 02 Outliner

## Demo (acceptance test)

1. Type `. buy milk`. It renders as `•`. Cmd-Enter turns it to `×`. Cmd-Enter again turns it back.
2. Type `/` and choose "task" from the popup. The line gets `. `.
3. Type `- o well`. It stays a note.
4. Create a parent task with 2 open sub-tasks and complete the parent. The toast appears. "Complete them too" completes both.
5. Open the Tasks screen. Open tasks from today and yesterday are listed. Editing one there changes it on its page.

Automated by issue 07 (`npm run e2e`). Run on the deployed site by issue 08.
