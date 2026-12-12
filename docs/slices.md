# Mindful Log — Slices

These are the vertical slices, in build order. Each slice can be tested end to end on the deployed site and ends in a working app that you can use every day. Issues are created only when a slice is marked `ready`, in `docs/issues/slice-NN-<name>/`.

Spec: [SPEC.md](SPEC.md) · Vocabulary: [GLOSSARY.md](GLOSSARY.md) · Decisions: [adr/](adr/)

## Rules

- **Status**: `planned` → `ready` (broken into issues) → `in progress` → `done`.
- **End to end**: each slice's **Demo** is its acceptance test. Single-node demos are automated as Playwright tests, run locally (`npm run e2e`). Demos with several nodes or a phone are run by hand and listed in `docs/manual-tests.md`. Pure modules also get `node --test` unit tests.
- **Phone width**: every demo also passes at a 390px viewport. Basic responsive layout is part of each slice, not a separate one.
- **Deploy**: every finished slice deploys to `mindfullog.github.io` for daily use.
- **Data**: data can be thrown away up to slice 4. From slice 4 on, every change to the data format must keep existing data working: either an in-app migration on load, or an export/import round trip that keeps every record.
- **Build order**: the app must work on one computer first. The vault, sync and the phone come after the MVP cut-over.

## Overview

| # | Slice | Needs | Status |
|---|---|---|---|
| 01 | Walking skeleton | – | in progress |
| 02 | Outliner | 01 | in progress |
| 03 | Signifiers and tasks | 02 | in progress |
| 04 | Export, import and CLI | 03 | done |
| 05 | Pages and links | 03 | done |
| 06 | Dates, events and calendar | 05 | done |
| 07 | Future log and month pages | 06 | done |
| 08 | Migration | 07 | done |
| 09 | Recurrence and routines | 06 | done |
| 10 | Habits | 05 | done |
| 11 | Timers | 10 | done |
| — | **MVP cut-over**: stop using `~/diary` on this computer | 01–11 | — |
| 12 | Vault | 04 | done |
| 13 | Pairing and sync | 12 | planned |
| 14 | Device management | 13 | done |
| 15 | Contacts and vCard | 05 | planned |
| 16 | Review, audit and notifications | 10, 11 | done |
| 17 | Phone | 13 | in progress |
| — | **Backlog** (not yet ordered) | | |
| 18 | Date picker: log on any date | 06, 07 | done |
| 19 | Calendar editing | 06 | done |
| 20 | Timed events with start and end | 06 | done |
| 21 | Keyboard shortcuts | 11 | ready |
| 22 | In-editor shortcut leader | 21 | ready |
| 23 | Help page | 21 | ready |

---

## 01 — Walking skeleton

- **Status**: in progress ([issues](issues/slice-01-walking-skeleton/))
- **Goal**: Open the site, type lines on today's page, reload, and they are still there.
- **Scope**:
  - New repo layout copied from tacit: vendored and pinned Alpine; Tailwind build; `node --test`; Playwright set up as a dev dependency (§4.1).
  - GitHub Pages deploy of `mindfullog/mindfullog.github.io`.
  - No CSP meta tag (§11, U21: deferred, standard Alpine build).
  - IndexedDB store without encryption: `records` and `meta` stores, keeping the full record envelope (`id`, `type`, `hlc`, `base`, `deleted`, `data`) and `hlc.js` from day one, so sync can be added later without a schema change (§4.3, §7.1).
  - Journal screen: today's page record, plus top-level blocks only. A textarea for the focused block and rendered divs for the others. Enter makes a new block, Backspace on an empty block deletes it, clicking edits (§8.3, partial).
  - Shell: sidebar on desktop and bottom bar at phone width, with only Journal enabled.
  - PWA shell: `manifest.webmanifest`, and `sw.js` caching the app shell, with a "New version, reload" prompt (§10).
- **Out of scope**: nesting, signifiers, other days, the vault, everything else.
- **Demo**:
  1. Open the site. Today's date is the heading.
  2. Type 3 lines with Enter between them. Click the second and edit it. Clear the third with Backspace until it is deleted.
  3. Reload. Two lines remain, with the edit applied.
  4. Go offline (DevTools). Reload. The app loads and the lines are shown.
  5. Repeat at 390px width.

## 02 — Outliner

- **Status**: in progress ([issues](issues/slice-02-outliner/))
- **Goal**: Today's page behaves like a Logseq outline.
- **Scope**:
  - Unlimited nesting with Tab and Shift-Tab.
  - Alt-↑/↓ moves a block. A drag handle moves a block or gives it a new parent.
  - Shift-Enter for multi-line blocks.
  - Deleting a block deletes its children.
  - Undo and redo stack (§8.3).
  - Fractional `order` and `outline.js` with tree repair (§7.3).
  - Earlier days load by infinite scroll below today.
  - `createdAt` time shown in the gutter.
  - Rendered markdown through marked and DOMPurify (§11).
- **Out of scope**: signifiers, links, dates.
- **Demo**:
  1. Build a 3-level outline. Indent, outdent and move blocks. Drag one block under another parent.
  2. Delete a parent and check that its children are gone. Undo, and they are back. Redo.
  3. Write a multi-line block containing `**bold**` and check that it renders bold.
  4. Reload. The structure is the same.
  5. Write on yesterday's page using a fixed system date in Playwright. Scroll down from today and check that yesterday shows.

## 03 — Signifiers and tasks

- **Status**: in progress ([issues](issues/slice-03-signifiers-and-tasks/))
- **Goal**: Write rapid-log lines whose symbols decide what they are, and complete tasks.
- **Scope**:
  - `signifiers.js`: the grammar except dates and recurrence, i.e. `-` `.` `x` `>` `~` `o` `!` and `*`. A leading `- ` forces a note; there is no other escape (§8.2).
  - Glyph rendering. Cmd-Enter toggles a task between open and done. Enter on a task line continues with a new task.
  - Autocomplete mechanism in `editor.js`, with `textarea-caret` positioning, keyboard handling and undo as one step (§8.3). Triggered by `/` only, offering the signifier aliases.
  - Completing a parent that has open children: completion goes ahead, and a toast offers "Complete them too" and Undo (§8.5).
  - Tasks screen: open tasks from all pages, without date grouping yet, editable in place.
- **Out of scope**: dates, `<`, `=`, `[[`, `@`/`+` filters (those come in 05).
- **Demo**:
  1. Type `. buy milk`. It renders as `•`. Cmd-Enter turns it to `×`. Cmd-Enter again turns it back.
  2. Type `/` and choose "task" from the popup. The line gets `. `.
  3. Type `- o well`. It stays a note.
  4. Create a parent task with 2 open sub-tasks and complete the parent. The toast appears. "Complete them too" completes both.
  5. Open the Tasks screen. Open tasks from today and yesterday are listed. Editing one there changes it on its page.

## 04 — Export, import and CLI

- **Status**: done ([issues](issues/slice-04-export-import-cli/))
- **Goal**: Back up to git, and restore without losing anything.
- **Scope**:
  - `export-tree.js`: one outline markdown file per page, an `mfl` comment per block, and `manifest.json` (§9.1).
  - Export download with fflate.
  - Import with validation that writes nothing unless the whole export is valid (§9.2):
    - on an empty node, a plain import (no account exists until 13);
    - on a node that has data, a merge.
  - `cli/mindfullog-commit` (§9.3).
  - Settings screen with a Data section.
  - From this slice on, the data format must stay compatible.
- **Out of scope**: account creation on import (13), vCard (15).
- **Demo**:
  1. Write a nested outline over two days, export it, and unzip it. The files are readable outlines.
  2. Run `mindfullog-commit export.zip --repo <tmp clone> --no-push`. One commit is created. Delete a block, export again, run the CLI again. The git diff shows only that line removed.
  3. Import the zip into a fresh browser profile. Every page and block is identical, including the order and nesting.
  4. Import a corrupted zip. An error list is shown, and nothing is written.
  5. Run the CLI on a dirty repo. It refuses.

## 05 — Pages and links

- **Status**: done ([issues](issues/slice-05-pages-and-links/))
- **Goal**: Notes and collections as linked pages, found with Cmd-K.
- **Scope**:
  - Named pages with namespaces. Page IDs come from the title (§7.2).
  - Page screen, showing the page's blocks plus Linked references.
  - Namespace pages list their child pages.
  - `[[` and `#` autocomplete, with "Create page" (§8.3).
  - Rename a page, rewriting every link to it.
  - `/move <page>`.
  - `@context` and `+project` markers, used as filters on the Tasks screen.
  - Cmd-K palette backed by a MiniSearch index of page titles and block text (§8.14).
- **Out of scope**: the link audit (16) and properties (10/15).
- **Demo**:
  1. On today's page, type `Dune [[reading/books]]` using autocomplete and choose "Create page".
  2. Open `reading/books`. Dune is listed under Linked references. Open `reading`, which lists `books`.
  3. Type `#idea`, then open the `idea` page.
  4. Rename `reading/books` to `reading/novels`. Today's block now shows `[[reading/novels]]`.
  5. Cmd-K, type `dune`, and the block is found. Type a new name and create a page from the palette.
  6. On the Tasks screen, filter by `@home`.
  7. Use `/move reading/novels` on a block. It moves there.

## 06 — Dates, events and calendar

- **Status**: done ([issues](issues/slice-06-dates-events-calendar/))
- **Goal**: Dated tasks and events show where they belong.
- **Scope**:
  - `dates.js`: chrono-node plus the custom formats (§8.2).
  - Date chip, with override and removal (`dateOverride`).
  - Times.
  - `o` events, with and without a time.
  - Due dates on tasks. The Tasks screen groups by overdue, today, upcoming and undated.
  - "Scheduled here" on day pages, and today's header (§8.10, items 2 only).
  - Calendar screen built on [FullCalendar](https://fullcalendar.io/) (§8.1), read-only:
    - MIT standard bundle (dayGrid, timeGrid, interaction). Vendored and pinned like the other dependencies. The global build (`index.global.min.js`) is loaded with a script tag, because the ESM packages use bare imports and the app has no bundler.
    - `views.js` is the source of events and passes plain events to FullCalendar. FullCalendar's rrule plugin is not used.
    - Day and week views with an hour grid. Timed events are placed by time, untimed events in an all-day row.
    - Month view as a grid with events listed in each cell, and "+N more" when a cell overflows (`dayMaxEvents`).
    - Toolbar: Today, previous and next, view switcher, and the current range as the title.
    - Clicking an event opens its day page.
    - FullCalendar's CSS variables themed to match Tailwind.
    - Day view by default at phone width.
- **Out of scope**: `<`, month and future pages (07), recurrence (09), creating, editing or moving events in the calendar (19).
- **Demo**:
  1. Type `o fri 14:30 dentist`. A chip shows the date of next Friday. The block stays on today's page.
  2. Open Friday's page. The block is under Scheduled here and can be edited there.
  3. Open the Calendar. The week view shows an hour grid, with the dentist event in the 14:30 slot on Friday. An untimed event shows in the all-day row.
  4. Switch to month view. A day with 5 events shows "+N more".
  5. Type `. march planning`, which chrono reads as a date. Remove the chip. The block has no date, and it stays undated after a reload.
  6. Type `. 2027 Mar 14 renew passport`. The Tasks screen shows it under upcoming.
  7. Using a fixed system date, an overdue task appears under overdue.
  8. At 390px width the Calendar opens in day view.

## 07 — Future log and month pages

- **Status**: done ([issues](issues/slice-07-future-log-month-pages/))
- **Goal**: Plan beyond this month, BuJo-style.
- **Scope**:
  - `<` signifier: the date is required, and the chip opens straight away.
  - Dates that are a month or a year.
  - Month pages `YYYY-MM` and `future/YYYY`.
  - Future Log screen, editable, with month sections plus "this year, no month" (§8.1).
  - `/goal` adds a task to the current month page.
  - "Scheduled here" on month and future pages.
- **Out of scope**: carrying goals over to the next month (08).
- **Demo**:
  1. Type `< 2027 Mar call bank` on today's page. The Future Log for 2027 shows it under March.
  2. Type a block directly in the Future Log, under "this year, no month". It is stored on `future/2027`.
  3. `/goal read 2 books` appears on the current month page.
  4. Open the month page for March 2027. The scheduled block is listed.

## 08 — Migration

- **Status**: done ([issues](issues/slice-08-migration/))
- **Goal**: The daily and monthly BuJo migration ritual.
- **Scope**:
  - "Open from earlier" panel, with migrate (`>`), schedule (`<`), cancel (`~`) and "Migrate all".
  - The panel also lists untyped blocks from the last 7 days (§8.6).
  - Monthly variant on the month page.
  - Start day (§8.10).
- **Demo**:
  1. With a fixed system date: leave 2 tasks open yesterday, then open today.
  2. The panel lists both. Migrate one: the original shows `›`, and today has a copy with its open children.
  3. Schedule the other to the next month: the chip opens straight away.
  4. An untyped line from 3 days ago is listed. Make it a task.
  5. Move the date to the 1st of the next month. The month page lists last month's open goals, and Start day offers the month migration.

## 09 — Recurrence and routines

- **Status**: done ([issues](issues/slice-09-recurrence-routines/))
- **Goal**: Repeating tasks, repeating events and daily routines.
- **Scope**:
  - `every` grammar and `recurrence.js`.
  - Completing a recurring task creates the next occurrence, including open descendants (§8.4).
  - Recurring events expanded in the Calendar: `views.js` expands them with `recurrence.js` before passing them to FullCalendar.
  - Routines (`o every day HH:MM`): a checklist in today's header, stored as `routine-check` records. Routines are shown in the Calendar at their time.
- **Demo**:
  1. Complete `. every 1w weekly review`, which has 2 sub-tasks. A new open occurrence is created for next week, with its sub-tasks open.
  2. The calendar month view shows `o every month 14 rent` on the 14th of each month. The week view shows `o every day 07:00 walk` in the 07:00 slot each day.
  3. `o every day 07:00 walk` appears in today's routines. Tick it. Tomorrow, using a fixed date, it is unticked again.
  4. Export. `meta/routine-checks/` contains the check.

## 10 — Habits

- **Status**: done ([issues](issues/slice-10-habits/))
- **Goal**: Track habits by writing `=` lines.
- **Scope**:
  - Properties (`key:: value`) parsed and rendered as a table (§8.11).
  - Habit pages `habits/<name>` (§8.8).
  - `=` entries, with values parsed against the habit's params.
  - `/habit` and `=` autocomplete.
  - Warning plus "Create habit" for an unknown habit.
  - Dashboard with Chart.js: day, week and month scales, goal line, volume, streaks.
  - Habit chips in today's header.
- **Demo**:
  1. Create `habits/water` with `type:: quantified`, `params:: amount ml` and `goal:: 2000`.
  2. Log `= water 250` three times today. The dashboard shows 750 for the day and the goal line.
  3. Create `habits/read` as boolean. Its chip shows in today's header. Tap it, and `= read` is inserted.
  4. `= workout 60x10` on a two-param habit charts volume 600.
  5. `= unknownhabit` shows the warning and the "Create habit" button.

## 11 — Timers

- **Status**: done ([issues](issues/slice-11-timers/))
- **Goal**: Pomodoro and meditation run inside the journal.
- **Scope**:
  - `timers.js`: state computed from timestamps.
  - `/pomo` and `/med` turn the block into a timer block, shown inline with controls.
  - Full-screen overlay with Wake Lock.
  - Focus, break and long-break cycle, plus confirming the intention.
  - Write-back: `Pomodoro: …` and `= pomodoro 1`, or `Meditation` and `= meditate N` (§8.9).
  - At most one timer of each kind.
  - Pomodoro and meditation settings in Settings.
- **Demo**:
  1. `/pomo 1 write spec`. A countdown runs inline. Keep typing other blocks while it runs.
  2. Reload in the middle of the countdown. It resumes with the correct remaining time.
  3. Open full screen, then close it again.
  4. At the end, confirm the intention. Both blocks appear, and the habit dashboard counts 1.
  5. Start a second `/pomo`. A prompt appears before the first is stopped.
  6. `/med 1` completes on its own and writes its two blocks.

---

### MVP cut-over

Slices 01–11 are done. Daily use on this computer moves to mindfullog, and `~/diary` stays only for the `/do*` skills. Before switching, do a manual run of every demo from 01–11 on the deployed site, and run an export, commit and import round trip.

---

## 12 — Vault

- **Status**: done ([issues](issues/slice-12-vault/))
- **Goal**: Data on disk is encrypted. Unlocking needs the passphrase only after logout or when the session expires.
- **Scope**:
  - Local passphrase setup, with PBKDF2 and the DEK wrapped.
  - Lock screen, sessions, idle timeout setting, Log out (§5).
  - Records encrypted with AES-GCM in `records`, with `id`, `type` and `hlc` kept in plaintext (§4.3).
  - **One-time migration that encrypts the existing plaintext records in place** the first time a passphrase is set.
  - Change passphrase. Reset node.
- **Demo**:
  1. On a node that already has data from the earlier slices, set a passphrase. Every record is now ciphertext in DevTools, and the pages still show.
  2. Reload. No prompt appears (the session is active).
  3. Log out. The lock screen appears. A wrong passphrase is rejected. The right one unlocks.
  4. Set the timeout to 1 hour and move the clock forward. The node is locked.
  5. Change the passphrase, then unlock with the new one.
  6. Reset node, with the typed confirmation. The node is empty.

## 13 — Pairing and sync

- **Status**: done ([issues](issues/slice-13-pairing-sync/)). Verified 2026-12-10 on https://mindfullog.github.io over public relays: demo steps 1–4 (pair, live edit, offline conflict, wrong code).
- **Goal**: Two computers share one journal.
- **Scope**:
  - Create account. The account key is stored encrypted.
  - HKDF room derivation (§6).
  - Pairing code and the pairing protocol, including DTLS fingerprint binding (§6.1–6.2). This first requires checking the Trystero version, the relay option name and `getPeers()` (§13).
  - Sync room: `hello`, `want`, `recs`; digest sync; live broadcast (§7.4).
  - Merge with HLC and conflict blocks (§7.3).
  - Tab leader via Web Locks and BroadcastChannel (§7.5).
  - "Last synced" indicator.
  - Import export on a fresh node creates an account (§9.2).
  - Relay setting.
- **Demo** (manual, two browser profiles; Playwright with two contexts where possible):
  1. Profile A: create an account. Profile B: pair using A's code. B gets all of A's pages.
  2. Type on A. It appears on B within seconds.
  3. Take both offline. Edit different blocks on each, and the same block on both. Bring them back online. They converge, with one conflict block on both.
  4. A wrong code fails on the new node. A used code can't be used again. An expired code fails.
  5. Open two tabs on A. Only one tab joins the room. An edit in the other tab still reaches B.
  6. A third profile imports A's export: it becomes a new, separate account.

## 14 — Device management

- **Status**: done ([issues](issues/slice-14-device-management/)). Verified 2026-12-10 on https://mindfullog.github.io over public relays: all 12 slice 14 e2e tests incl. the three-profile demo (steps 1–4).
- **Goal**: Remove a lost device.
- **Scope**:
  - Devices page: list and rename.
  - Rotate key (signed `rotate`).
  - Remove device with a signed `wipe`.
  - Old-room listeners, `rotated` prompt to pair again, best-effort wording in the UI (§6.3–6.5).
- **Demo** (manual, three profiles A, B, C):
  1. All three are paired. C goes offline.
  2. On A, remove B while B is online. B is wiped and shows the removed message.
  3. A and the other online nodes switch to the new room. C comes back online and is told to pair again. Its data is kept. C pairs again, and its offline edits merge.
  4. Remove a device that is offline. It is wiped the next time it opens while A is online.

## 15 — Contacts and vCard

- **Status**: planned
- **Goal**: An address book stored as pages.
- **Scope**:
  - `/contact` with the contact template.
  - Validation badge for a contact that has no phone or email.
  - vCard import (filling blanks only) and export (§8.11).
- **Demo**:
  1. `/contact Mahadev Electrician`. Fill in `phone::`. The properties table renders.
  2. Import a `.vcf` holding 3 vCards. 3 pages are created under `contacts/`. Import it again with one changed email: only the blank fields are filled.
  3. Export all contacts. The file opens in macOS Contacts.

## 16 — Review, audit and notifications

- **Status**: done ([issues](issues/slice-16-review-audit-notifications/)). Verified 2026-12-10 on https://mindfullog.github.io: demo steps 1–4, desktop and 390px.
- **Goal**: A weekly or monthly look back, keeping the link graph tidy, and timely nudges.
- **Scope**:
  - `/review week` and `/review month` as an overlay (§8.13).
  - `/audit` for orphans, links to empty pages, and shared-tag suggestions (§8.7).
  - Opt-in local notifications when a timer ends, a summary when the app is opened or comes to the foreground, and before a timed event starts, with the minutes before set in Settings (§8.12).
- **Demo**:
  1. With seeded data, `/review week` shows the correct counts for tasks done, habit completion and the top tags.
  2. `/audit` lists a seeded orphan page and a link to an empty page.
  3. Turn notifications on. A one-minute `/pomo` raises a notification. Opening the app shows a summary of what is due today.
  4. With "Notify before events" at 10 minutes, an event 10 minutes from now raises a notification.

## 17 — Phone

- **Status**: in progress
- **Goal**: The Android phone works as a capture device and a second node. iPhone is not supported.
- **Scope**:
  - Symbol toolbar above the keyboard (§8.1).
  - Install prompt and instructions.
  - `navigator.storage.persist()`.
  - Android specifics: keyboard handling, notifications through the service worker.
  - Wording in Settings about notifications on phones.
- **Demo** (manual, Android phone and desktop):
  1. Install the PWA on an Android phone, and pair it with the desktop.
  2. Capture `. call bank` using the toolbar. It syncs to the desktop while both apps are open.
  3. Use it in airplane mode: the app works, and the change syncs when the phone is back online.
  4. Indent and outdent using the toolbar buttons.

---

## Backlog

Slices that are not yet in the build order. A backlog slice moves to `planned` when it is given a place in the Overview.

## 18 — Date picker: log on any date

- **Status**: done
- **Goal**: Pick any date, past or future, and write on that day's page, or schedule an event to it.
- **Scope**:
  - Date picker in the Journal header that opens any day page, past or future. "Today" button to jump back.
  - Writing on a picked day page works like today's page: blocks are stored on that day.
  - Date picker inside the date chip, so a task or event can be set to any future date without typing it.
  - A `/date` command opens the picker and sets the block's date.
- **Out of scope**: date ranges (20), month and year pickers beyond what 07 already supports.
- **Demo**:
  1. Open the picker and choose a date 10 days ago. That day's page opens. Write a block. Reload. The block is on that day.
  2. Choose a date 3 months ahead. Write a block there. It shows on that day's page and on the calendar.
  3. On today's page type `o dentist`, open the chip's picker, choose a date next month. The block stays on today's page and shows under Scheduled here on the chosen day.
  4. Click "Today". Today's page is shown.
  5. Repeat at 390px width.

## 19 — Calendar editing

- **Status**: done ([issues](issues/slice-19-calendar-editing/))
- **Goal**: Create, edit and move events directly in the Calendar from 06, like Google Calendar or Outlook.
- **Scope**:
  - Click an empty slot to create an event at that date and time (`select`). The block is created on today's page with the date set.
  - Click an event to edit it in place, instead of opening its day page.
  - Drag an event to another slot to change its date or time (`eventDrop` writes the block's date back, through `dateOverride` where the text can't be rewritten).
  - Recurring events and routines (09) can't be dragged.
- **Out of scope**: events with an end time (20), moving one occurrence of a recurring event, external calendar sync.
- **Demo**:
  1. Click the Wednesday 10:00 slot and type `standup`. The event is created and shows under Scheduled here on Wednesday's page.
  2. Click the event and edit its text in place. The block on its page shows the edit.
  3. Drag `o fri 14:30 dentist` to Thursday 09:00. The block's date and time change, and its chip shows Thursday 09:00.
  4. Reload. The changes are kept.
  5. Repeat at 390px width.

## 20 — Timed events with start and end

- **Status**: done ([issues](issues/slice-20-timed-events/))
- **Goal**: Events that span a start time and an end time.
- **Scope**:
  - Grammar for time ranges, e.g. `o fri 14:30-15:30 dentist` and `o fri 2pm to 3pm dentist`, in `dates.js` (§8.2).
  - Events that span several days, e.g. `o 2027 Mar 14 - 2027 Mar 16 conference`.
  - The date chip shows the range, and the picker can set a start and an end.
  - The calendar draws the event across its time range, and multi-day events across the days.
  - Notifications (16) fire at the start time.
- **Out of scope**: recurring ranges beyond what `every` supports.
- **Demo**:
  1. Type `o fri 14:30-15:30 dentist`. The chip shows Friday 14:30–15:30.
  2. The calendar day view draws the event from 14:30 to 15:30.
  3. `o 2027 Mar 14 - 2027 Mar 16 conference` shows across 3 days in the week and month views.
  4. Change the end time in the chip. The calendar updates.
  5. An end time before the start time is rejected with a message.

## 21 — Keyboard shortcuts

- **Status**: ready ([issues](issues/slice-21-keyboard-shortcuts/))
- **Goal**: Go to any screen and start any kind of entry from the keyboard, and see every shortcut with `?` (SPEC §8.15).
- **Scope**:
  - `src/shortcuts.js`: one registry of the `g·` and `n·` trees plus the editor and global keys, and a pure sequence resolver (key sequence → action, pending or cancel).
  - Bare `g` and `n` roots outside text fields. The overlay of next keys shows on the root, with the 4-second timeout, `Esc`/click cancel and silent cancel on an unknown key, as `~/diary`.
  - `g·` navigates by hash route. `g d` opens today on the Journal.
  - `n·` appends an empty block at the end of today's Journal page with the signifier typed (`. `, `* . `, `o `, `- `, `! `, `= `, `< `) and the caret after it. `n f` and `n m` prefill `/pomo ` and `/med ` with completion open.
  - `?` opens the full overlay: Go, New, Editor and Global groups.
  - Disabled while the vault is locked or another overlay is open. No `?` overlay on touch devices.
  - Sidebar tooltips show each screen's sequence.
- **Out of scope**: shortcuts while the caret is in a block (22), the Help page and the overlay's links to it (23), rebinding, palette commands.
- **Demo**:
  1. On the Pages screen press `g c`. The Calendar opens. Press `g f`, `g h`, `g s`, `g t`, `g p`, `g j`. Each opens its screen.
  2. Press `n t`. Today's Journal shows a new last block `. ` with the caret after it. Type `buy milk`, press `Esc`. The task is on today's page.
  3. Repeat with `n e`, `n p`, `n n`, `n i`, `n h`, `n s`. Each block starts with its signifier.
  4. Press `n f`. A new block holds `/pomo ` and the completion popup is open. Type `20 write` and Enter. A 20-minute pomodoro runs.
  5. Press `g`, wait 5 seconds. The overlay closes and `c` does nothing.
  6. Press `?`. The overlay lists every group. `Esc` closes it.
  7. With the caret in a block, type `gn?`. The text is typed and no overlay opens.
  8. Hover the Calendar sidebar item. The tooltip reads `Calendar (g c)`.

## 22 — In-editor shortcut leader

- **Status**: ready ([issues](issues/slice-22-editor-leader/))
- **Goal**: Start a shortcut sequence while the caret is in a block, with a leader chosen per device (SPEC §8.15).
- **Scope**:
  - Settings → Keyboard: radio group `Alt+g/n`, `Ctrl+;`, `Ctrl+d`, Off, stored in `localStorage`, plus a "Show all shortcuts (?)" link.
  - The leader starts the same `g·`/`n·` sequences from inside a block. `Alt` is matched on `event.code`.
  - e2e check that Option+N on macOS leaves no `˜` in the textarea. The result sets the default: `Alt+g/n` if it passes, `Ctrl+;` if not.
  - The `?` overlay and sidebar tooltips show the chosen leader.
- **Out of scope**: rebinding any other key.
- **Demo**:
  1. With the default leader, caret in a block, press `Alt+n` then `t`. A new task block opens at the end of today and the first block's text is unchanged.
  2. In Settings → Keyboard choose `Ctrl+;`. In a block press `Ctrl+;` `g` `c`. The Calendar opens.
  3. Choose `Ctrl+d`. In a block press `Ctrl+d` `n` `e`. A new event block opens.
  4. Choose Off. `Alt+n` in a block does nothing. `Esc` then `n t` works.
  5. Reload. The choice is kept. The `?` overlay shows the chosen leader.

## 23 — Help page

- **Status**: ready ([issues](issues/slice-23-help-page/))
- **Goal**: An in-app guide to every feature, with examples (SPEC §8.16).
- **Scope**:
  - `#/help` screen with a sidebar item and a sticky table of contents. `#/help/<section>` scrolls to the section, and Back and Forward work.
  - The 11 sections of SPEC §8.16, each with 1–3 examples of typed text and how it renders.
  - The `shortcuts` section renders from the registry of 21 and shows the leader of 22.
  - `g ?` opens Help. Rows in the `?` overlay link to their Help section.
  - Phone: Help is listed in the phone navigation.
- **Out of scope**: a live sandbox, search inside Help, translations.
- **Demo**:
  1. Press `g ?`. Help opens with the table of contents.
  2. Click Timers in the table of contents. The URL is `#/help/timers` and the section is in view. Reload. It is still in view.
  3. In the `?` overlay click `n e`. Help opens at Signifiers, where events are described.
  4. Set the network to Offline in DevTools and reload. Help still opens.
  5. Repeat 1–2 at 390px width, through the phone navigation.

## 24 — Favourite pages

- **Status**: ready ([issues](issues/slice-24-favourite-pages/))
- **Goal**: Mark any page as a favourite; favourites show in a section at the top of the Pages tab.
- **Scope**:
  - `favourite` record type (`favourite:<pageId>`, `{ pageId, at }`), tombstone to unstar; synced, exported to `meta/favourites.json`.
  - Header star button, `/favourite` palette command, `p s` shortcut (page screen only, in-editor leader too).
  - Pages tab: Favourites section sorted by raw title, no duplicates in the recent list, hidden when empty or searching; star marker in search results.
  - Rename moves the favourite in the same batch. Orphan favourites are filtered out on read.
- **Out of scope**: favourites in the sidebar or phone navigation, ranking in palette or link autocomplete, manual ordering.
- **Demo**: see the [issues README](issues/slice-24-favourite-pages/README.md#demo-acceptance-test).

## 25 — Nested children in views

- **Status**: ready ([issues](issues/slice-25-nested-children/))
- **Goal**: A block's nested children are shown as part of it, Logseq-style: under each task on the Tasks screen and under each linking block in Linked references.
- **Scope**:
  - `subtreeOf(blocks, id)` in `outline.js`: every live descendant in outline order, of any kind.
  - Tasks screen: each task shows its subtree read-only, collapsed by default with a count. Expanding is per view and lasts for the session. An open sub-task keeps its own top-level item, and grouping and the marker filter use only that item.
  - Linked references: each linking block shows its subtree read-only and follows the source page's fold state (`saveFold`, kept per device). A child does not inherit its parent's link. A linking block whose ancestor links the same page is dropped as a separate entry.
  - A block anchor route: it opens the block's page, unfolds its ancestors, scrolls to the block and focuses it. Clicking a child goes there.
  - Live refresh: the Tasks screen through `refresh()`, and references when `session.show` fires.
- **Out of scope**: editing children in place, subtrees in Scheduled here, Open from earlier, the Future Log or the calendar popover, and link inheritance (path-refs) for queries.
- **Demo**:
  1. Write the task `. pack` with a nested note and an event. On Tasks it shows "▸ 2". Expand it. Both children render with their glyphs.
  2. Nest the sub-task `. passport` under `. pack`. It is listed on its own and also under `pack`.
  3. Write `#reading` with a child `chapter 3`. Open `reading`. The reference shows the child. Add `#reading` to the child too. The reference is listed once.
  4. Click the child in the reference. Its page opens, scrolled to it, with the caret in it, unfolded even if its parent was folded.
  5. Edit the child on another device. The open Tasks and Page screens update.
