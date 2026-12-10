# 02 — Edit an event in place

Type: AFK
**Status:** TODO

## Parent

Slice 19 README.

## What to build

Clicking an event opens a popover with its block text, instead of going to its day page. Enter saves the text to the block (an undo-able edit through the normal record edit), Escape cancels. The popover has a link to open the block's page (the old click behaviour). Recurring events open the same editor; editing changes the whole series.

## Acceptance criteria

- [ ] Clicking an event shows its text in an editable popover.
- [ ] Saving changes the block; its page shows the edit and the calendar redraws.
- [ ] Escape leaves the block unchanged.
- [ ] "Open page" goes to the block's page.
- [ ] Works at 390px width.

## Blocked by

None - can start immediately.
