# 02 — Complete a recurring task

Type: AFK
**Status:** TODO

## Parent

Slice 09 README. Reference: SPEC §8.4 (Recurring task).

## What to build

Completing a `. every …` task (Cmd-Enter, `/done`, typing `x`, or on the Tasks screen) sets `x` on this occurrence and, in the same undo step, creates a sibling straight after it with the same text set to `.`, dated at the next occurrence after the old one (as `dateOverride`). Open descendant tasks are copied under it as open tasks, nested among themselves; the originals are left as they were.

## Acceptance criteria

- [ ] Unit tests for the plan: next date, copied open descendants, done/note descendants not copied.
- [ ] Completing on the Journal creates the next occurrence; one Cmd-Z removes it and reopens the original.
- [ ] Uncompleting (`x` → `.`) creates nothing.
- [ ] `npm test` passes.

## Blocked by

- 01-recurrence-grammar
