# 04 — Complete a parent with open sub-tasks

Type: AFK
**Status:** TODO

## Parent

Slice 03 README. Reference: SPEC §8.5; ADR 0004 (reverses diary ADR 0009); SPEC §14 U9.

## What to build

Completing a parent task that has open descendant tasks goes ahead, then offers to finish the rest.

- Cmd-Enter on a `.` block with open descendant tasks (any depth, `.` only) completes the parent as in issue 02 and shows a toast: "N open sub-tasks: [Complete them too] [Undo]".
- **Complete them too**: sets every open descendant task to `x` (with `stateAt`) as one undo step.
- **Undo**: same as Cmd-Z on the parent toggle.
- The toast dismisses on its own after a few seconds, on Esc, or on the next edit. One toast at a time; a new one replaces the old.
- Toast is a small reusable shell component (bottom of the screen, above the bottom bar at 390px); later slices reuse it.
- Counting open descendants is pure (`outline.js` + `signifiers.js`), unit-tested.

## Acceptance criteria

- [ ] Unit test: open-descendant count ignores notes, done tasks and deleted blocks; counts nested levels.
- [ ] Parent with 2 open sub-tasks: Cmd-Enter → parent `×`, toast reads "2 open sub-tasks"; "Complete them too" → both `×`; Cmd-Z reopens both sub-tasks only.
- [ ] "Undo" on the toast reopens the parent.
- [ ] Parent with no open sub-tasks shows no toast.
- [ ] `npm test` and `npm run e2e` pass, desktop and 390px.

## Blocked by

- 02-task-keys
