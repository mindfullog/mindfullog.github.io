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

- [ ] Install to the home screen (Add to Home Screen on iOS, Install app on Android). The icon and the name "Mindfullog" are right.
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
