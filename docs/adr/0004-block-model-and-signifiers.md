# Every line is a block on a page; its kind comes from a BuJo signifier in the text

Mindful Log has one main screen: today's journal page, edited as an outline in the style of Logseq. Every line the user writes is a `block` record `{ pageId, parentId, order, text }`, and nesting has no limit. Pages are journal days, months, `future/YYYY`, and named pages. Notes and collections are merged into named pages, with namespaces in place of folders.

What a block is comes from the start of its text, parsed every time it is read, never stored as a type:
- the BuJo signifiers `-` note, `.` task, `x` done, `>` migrated, `<` scheduled, `~` cancelled, `o` event, `!` idea, `=` habit entry, and a `*` prefix for priority;
- optionally followed by `every …` recurrence, a chrono-node date and a time.

`/` actions cover things that have side effects (`/pomo`, `/med`, `/goal`, `/habit`, `/contact`, `/move`). Each signifier also has a `/` alias.

The other screens are views built from blocks, and you can edit in them: Tasks, Calendar, Future Log, Habits, plus a Cmd-K palette. A dated block stays on the page where it was typed and appears as a reference on the date it targets.

## Why

The old diary needed a separate screen and form for each kind of data: inbox, tasks, journal, monthly log, future log, calendar, habits, contacts and so on. Capturing anything meant switching screens first. With a signifier in the text:
- changing what a line is takes one keystroke and needs no migration between record types;
- the journal day shows everything that happened, including timers, habit entries and events;
- most special-purpose record types and screens disappear.

## Considered options

- **Typed records behind a single input box**. The day screen merges task, journal-line, event and other records into one view. Rejected: changing a line's symbol means deleting and recreating it as another type, nesting such as sub-tasks or notes under an event needs separate rules for each type, and the view and the storage disagree about what a line is.
- **Slash commands only, no signifiers** (Logseq). Rejected: it is slower for rapid logging, and the type would not be visible in the plain text or in the export.
- **Unicode BuJo glyphs typed directly**. Rejected: they are hard to type on both keyboards and phones. ASCII signifiers are rendered as glyphs instead, and phones get a toolbar of symbols.
- **EasyMDE/CodeMirror (the editor diary uses)**. Rejected: it edits a whole document, not an outline, its key bindings clash with the outliner keys, and CodeMirror 5 behaves badly on iOS. Each focused block uses a plain `<textarea>` instead.
- **`contenteditable` (plain text, or with live styling)**. Rejected for v1. Its only gain for autocomplete is native caret coordinates, which `textarea-caret` provides. Live styling would bring caret-mapping and phone input-composition bugs. Switching later only touches `editor.js`.

## Consequences

- The text is the only source of truth. Indexes and views are worked out from the text in memory after unlock.
- chrono-node can misread words at the start of text as a date (`. march planning`). A date counts only right after the signifier, every parsed date is shown as a chip the user can override, and the resolved ISO value is stored.
- There is no inbox: untyped blocks on today's page and the "Open from earlier" panel replace capture and triage.
- No `((block))` references and no query language in v1. Views are fixed queries.
- Export becomes one readable outline markdown file per page ([ADR 0003](0003-per-record-lww-with-hlc.md), SPEC §9).
- Diary ADR 0009 (a parent can't be completed while sub-tasks are open) is reversed. Completing a parent with open descendants is allowed, with a toast offering to complete them too.
