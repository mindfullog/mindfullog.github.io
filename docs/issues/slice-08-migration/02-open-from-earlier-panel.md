# 02 — "Open from earlier" panel on today's page

Type: AFK
**Status:** TODO

## Parent

Slice 08 README. Reference: SPEC §8.6, §8.10 (header order).

## What to build

At the top of today's header, above "Scheduled here", a panel lists every open task (`.`) on earlier journal pages, shown only when not empty. A task whose ancestor is an open task is not listed on its own: it moves with its parent. Each item links to its page and has Migrate, Schedule and Cancel; the panel has "Migrate all".

- Migrate puts the copy at the end of today's page, which shows it at once.
- Schedule makes the block `<` and opens its date chip editor in the panel; the item stays until the editor closes.
- Each action is one undo step, and earlier days on screen show the new signifier.

## Acceptance criteria

- [ ] Two tasks left open yesterday are listed; migrating one shows `›` on yesterday and a `.` copy (with open children) on today.
- [ ] Schedule opens the date editor; picking a month writes it, and the item leaves the panel.
- [ ] Cancel strikes the task through; Migrate all empties the panel.
- [ ] Cmd-Z undoes a migration.
- [ ] Works at 390px width. `npm test` and `npm run e2e` pass.

## Blocked by

- 01-migrate-plan
