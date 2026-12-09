# 06 — Edit tasks in place on the Tasks screen

Type: AFK
**Status:** DONE

## Parent

Slice 03 README. Reference: SPEC §8 intro ("every screen is editable with the same block editor"), §8.1, §8.3.

## What to build

Tasks on the Tasks screen are edited with the same block editor as the Journal, and the edit lands on the block's own page.

- Clicking a task focuses it as a textarea with its raw text; typing saves like on the Journal (same record, new HLC, same undo stack).
- Cmd-Enter completes it (issue 02) and it leaves the list after focus moves away, not while it is being edited.
- Structural keys that make no sense in a flat list (Tab, Shift-Tab, Alt-↑/↓, Enter creating a block, drag) do nothing here.
- Backspace on an emptied task deletes the block (and its descendants, as on the Journal) as one undo step.
- Shared editing logic (flush, commit, undo integration) is lifted out of the page-bound `journalApp` so both screens use it, rather than copied.
- Switching back to the Journal shows the edited text without a reload.

## Acceptance criteria

- [x] Edit yesterday's task on the Tasks screen, switch to Journal: yesterday's page shows the new text; reload keeps it.
- [x] Cmd-Enter on the Tasks screen marks the task done on its page; it disappears from Tasks after blur.
- [x] Cmd-Z on the Tasks screen undoes the edit there.
- [x] Tab and Enter do not change the outline from the Tasks screen.
- [x] `npm test` and `npm run e2e` pass, desktop and 390px.

## Blocked by

- 02-task-keys
- 05-tasks-screen
