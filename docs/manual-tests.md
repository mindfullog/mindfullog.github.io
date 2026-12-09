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
