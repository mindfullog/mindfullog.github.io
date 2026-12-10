# 02 — `/date` command and day picker in the date editor

Type: AFK
**Status:** DONE

## Parent

Slice 18 README.

## What to build

A `/date` action that opens the block's date editor. The date editor of a block with no date offers a day picker, so a date can be chosen without typing; typing a month or a year (`YYYY-MM`, `YYYY`) still works. Choosing a date writes it into the block as today, so the block stays on its page and shows under Scheduled here on the chosen day.

## Acceptance criteria

- [x] `/date` is offered in the `/` popup; accepting it opens the date editor on that block.
- [x] The editor of a dateless block has a day picker; choosing a day sets the block's date.
- [x] A month or year can still be typed for a dateless block.
- [x] `o dentist` + `/date` + a day next month: block stays on today, shows under Scheduled here on that day.
- [x] Unit test for the alias; `npm test` and existing e2e pass.

## Blocked by

None - can start immediately.
