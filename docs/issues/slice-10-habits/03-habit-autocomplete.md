# 03 — `/habit` and `=` autocomplete

Type: AFK
**Status:** DONE

## Parent

Slice 10 README. Reference: SPEC §8.8, §8.3 (autocomplete table).

## What to build

Typing `= ` at the start of a block offers habit names. `/habit` is offered by `/` autocomplete. Choosing a habit inserts `= <habit> `.

## Acceptance criteria

- [x] `= wa` offers `water`. Choosing it gives `= water `.
- [x] `/habit` then a habit name gives `= <habit> `.
- [x] Existing autocomplete keeps working.

## Blocked by

- 02-habit-entries
