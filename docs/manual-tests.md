# Manual tests

Checklists for demos that Playwright cannot automate: several nodes, a phone, real browsers other than Chromium, or the deployed site. Single-node demos live in `e2e/` and run with `npm run e2e` ([slices.md](slices.md), [SPEC §12](SPEC.md)).

Run each section against `https://mindfullog.github.io` after the slice is deployed. Use a fresh browser profile (or clear site data) before each run.

## Slice 01 — Walking skeleton

Run on each of: desktop Chrome, desktop Safari, and a phone (iOS Safari or Android Chrome).

For each browser:

- [ ] Open the site. The heading shows today's date as `YYYY-MM-DD` with the weekday, and an empty block has focus.
- [ ] Type 3 lines with Enter between them.
- [ ] Tap or click the second line and edit it.
- [ ] Clear the third line with Backspace until it is deleted.
- [ ] Reload. Exactly two lines remain, with the edit applied.
- [ ] Go offline (DevTools Network "Offline" on desktop, airplane mode on the phone). Reload. The app loads and shows the two lines.
- [ ] Go back online, close the tab, reopen the site. The two lines are still there.
- [ ] The navigation is a sidebar on desktop and a bottom bar on the phone, with only Journal enabled.
- [ ] On iOS Safari, focusing a line does not zoom the page.
- [ ] Narrow the desktop window to 390px wide. The demo above still passes, with no horizontal scrolling.

On the phone, also:

- [ ] Install to the home screen (Add to Home Screen on iOS, Install app on Android). The icon and the name "Mindful Log" are right.
- [ ] Launch from the home screen icon. The app opens standalone, without browser chrome, and shows the two lines.
- [ ] Turn on airplane mode, force-quit the app, and launch it again from the icon. It opens and shows the two lines.

On desktop Chrome, also:

- [ ] After a new deploy, reopen the site. The "New version available" banner appears, and Reload switches to the new version with the lines intact.

## Slice 02 — Outliner

Run on each of: desktop Chrome, desktop Safari, and a phone (iOS Safari or Android Chrome). Use a fresh browser profile (or clear site data) before each run.

For each browser:

- [ ] Build a 3-level outline: type a few blocks and use Tab and Shift-Tab to reach three levels. On a phone this needs a hardware keyboard; without one, build the nesting by dragging (below).
- [ ] Indent, outdent and move blocks with Tab, Shift-Tab and Alt-Up / Alt-Down. A moved block takes its children with it.
- [ ] Drag a block by its handle onto another parent and drop it to the right of that block's text. It becomes that block's child. Dropping in the upper or lower half of a row puts it before or after that row.
- [ ] Delete a parent by emptying it and pressing Backspace. Its children are gone.
- [ ] Undo (Cmd/Ctrl-Z). The parent and its children are back. Redo (Cmd/Ctrl-Shift-Z). They are gone again. Undo once more.
- [ ] Write a block with `**bold**`, press Shift-Enter and write a second line. Leave the block. It shows bold text and the second line on its own line.
- [ ] Reload. The structure, order and text are the same.
- [ ] Narrow the desktop window to 390px wide. A 5-level outline stays readable, with no horizontal scrolling.
- [ ] Earlier days: set the device date to yesterday, write a block, then set it back to today. Scroll down from today's page. Yesterday's page shows below with its block, newest day first.

On the phone, also:

- [ ] Drag by touch: put a finger on a block's drag handle, move it to the right of another block's text, release. The block becomes that block's child. The drop indicator shows where it will land, the page does not scroll while dragging, and the structure survives a reload.
- [ ] Swiping on a block's text (not the handle) scrolls the page and does not start a drag.
- [ ] Focusing a block does not zoom the page on iOS Safari.

## Slice 03 — Signifiers and tasks

Run on each of: desktop Chrome, desktop Safari, and a phone (iOS Safari or Android Chrome). Use a fresh browser profile (or clear site data) before each run.

For each browser:

- [ ] Type `. buy milk` and press Enter. The line shows a `•` glyph and the text "buy milk" without the `. `.
- [ ] Put the caret in that line and press Cmd/Ctrl-Enter. The glyph becomes `×`. Press it again. It is `•` again.
- [ ] Type `/` at the start of an empty line. A popup lists the aliases (note, task, done, migrate, cancel, event, idea, priority). Choose "task". The line becomes `. ` and no new line is added.
- [ ] Type `- o well`. It stays a note with a `–` glyph and the text "o well", not an event.
- [ ] Type `* . call bank`. It shows a star before the bullet.
- [ ] Build a parent task with 2 open sub-tasks (indent them under it) and complete the parent. A toast says "2 open sub-tasks" with "Complete them too" and "Undo". Choose "Complete them too". Both sub-tasks show `×`. Undo (Cmd/Ctrl-Z) reopens both sub-tasks and leaves the parent done.
- [ ] Complete another parent with open sub-tasks and tap the toast's "Undo". The parent is open again. Wait a few seconds with another toast showing. It disappears on its own.
- [ ] The toast sits above the bottom bar on the phone and is not cut off at the screen edge.
- [ ] Open the Tasks screen from the navigation. Open tasks from today and yesterday are listed, newest day first, each with its page date. Done, migrated and cancelled tasks are not listed. Set the device date to yesterday, write a task, then set it back to today to get yesterday's task.
- [ ] Tap or click a task's text on the Tasks screen and edit it. Open the Journal. The same block on its page shows the change. Reload. The change is kept.
- [ ] Complete a task on the Tasks screen with Cmd/Ctrl-Enter. It leaves the list once focus moves away.
- [ ] Tap a task's page date. The Journal opens at that day.
- [ ] Go offline (DevTools Network "Offline" on desktop, airplane mode on the phone) and reload on the Tasks screen. It opens and lists the tasks.
- [ ] Narrow the desktop window to 390px wide. The demo above still passes, with no horizontal scrolling on the Journal or the Tasks screen.

On the phone, also:

- [ ] Type `/` with the touch keyboard at the start of an empty line. The popup opens above the caret and does not hide the line being typed. Tap "task". The line becomes `. ` and the keyboard stays up.
- [ ] Type `/` after a space in the middle of a line (`a /`). The popup opens. Type `a/b`. It does not.
- [ ] With the touch keyboard open, the toast and the popup stay visible and are not covered by the keyboard or the bottom bar.
- [ ] Without a hardware keyboard, complete a task another way the app offers (the `/done` alias). The glyph becomes `×`.
- [ ] Focusing a line does not zoom the page on iOS Safari.

## Slice 04 — Export, import and CLI

- [ ] Write a nested outline over two days. Settings → Export downloads `mindfullog-export-<YYYY-MM-DD-HHMM>.zip`. Unzip it: each day is a readable outline under `journal/<YYYY>/`, plus `manifest.json`.
- [ ] `cli/mindfullog-commit export.zip --repo <tmp clone> --no-push` creates one commit `export: <device> <exportedAt>`. Delete a block, export again, run it again. `git diff HEAD~1 -- data/journal` shows only that line removed.
- [ ] Run the CLI with an untracked file in the repo. It refuses.
- [ ] In a fresh browser profile, Settings → Import the zip. Every page and block comes back, with the same order and nesting.
- [ ] Import a zip with a hand-broken page file. An error list names the file and line, and nothing changes.
- [ ] On the phone, Settings is in the bottom bar, and Export and Import work (the zip downloads; the file picker opens).

## Slice 05 — Pages and links

The demo is automated in `e2e/slice-05.spec.js` (desktop and 390px). Check what it cannot:

- [ ] On the phone, type `Dune [[reading/books` with the touch keyboard. The popup sits above the caret, is not covered by the keyboard or the bottom bar, and tapping "Create page" completes the link.
- [ ] On the phone, tap the search icon. The palette opens with the keyboard up, fits the screen, and tapping a result opens it with the caret in the block.
- [ ] On the phone, `/move` a block with the touch keyboard: the popup lists pages and tapping one moves the block.
- [ ] Press Cmd-K (not Ctrl-K) on a Mac. The palette opens.

## Slice 13 — Pairing and sync

The demo is automated in `e2e/slice-13.spec.js` (two to four contexts through a local Nostr relay). Check what it cannot:

- [ ] Pair two real machines over the internet with the default relays: the code entered on the second machine gives it the first machine's pages.
- [ ] Take one machine off Wi-Fi (not just the Relays setting), edit, and reconnect. It catches up without a reload.
- [ ] A wrong code or a code used a second time fails with "Pairing failed: start again" on the new machine. (The first machine cannot see a wrong-room attempt, so its code dies only at expiry.)
- [ ] Leave a code unused for 5 minutes. It no longer pairs, and the first machine shows the failure.
- [ ] On the phone, Settings shows Add device with the code and countdown, and the account screen accepts the code typed with the touch keyboard.

## Slice 17 — Phone (Android)

Android phone with Chrome, and the desktop, both on https://mindfullog.github.io/.

1. On the phone, Settings → Install app → Install (or Chrome menu → Install app). Open the installed app. Settings shows "Mindful Log is installed" and "Storage: kept". Pair it with the desktop (Settings → Add device on the desktop, pairing code on the phone).
2. On the phone, type `call bank` on today's page and tap `•` on the toolbar above the keyboard. The block reads `. call bank`. With both apps open, it shows on the desktop.
3. Turn on airplane mode. Close and reopen the app: it opens and shows today's page. Add `. buy milk`. Turn airplane mode off: the block shows on the desktop.
4. Add a block below, tap Indent: it moves under the block above. Tap Outdent: it moves back.
5. Settings → Notifications on. Start `/pomo 1`. When it ends, a notification shows.
