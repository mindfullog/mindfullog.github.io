# 02 — Complete a recurring task

Type: AFK
**Status:** DONE

## Parent

Slice 09 README. Reference: SPEC §8.4 (Recurring task).

## What to build

Completing a `. every …` task (Cmd-Enter or `/done`, on any screen) sets `x` on this occurrence and, in the same undo step, creates a sibling straight after it with the same text set to `.`, dated at the next occurrence after the old one: the date is written into its text after `every …`. An undated task's old occurrence is the day it is completed. Typing `x` over the signifier by hand, and "Complete them too" on recurring sub-tasks, do not create occurrences. Open descendant tasks are copied under it as open tasks, nested among themselves; the originals are left as they were.

## Acceptance criteria

- [x] Unit tests for the plan: next date, copied open descendants, done/note descendants not copied.
- [x] Completing on the Journal creates the next occurrence; one Cmd-Z removes it and reopens the original.
- [x] Uncompleting (`x` → `.`) creates nothing.
- [x] `npm test` passes.

## Blocked by

- 01-recurrence-grammar
