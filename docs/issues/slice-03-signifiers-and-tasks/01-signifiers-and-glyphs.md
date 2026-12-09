# 01 — Signifiers and glyphs

Type: AFK
**Status:** TODO

## Parent

Slice 03 README. Reference: SPEC §4.2 (`signifiers.js`), §8.2 (block grammar), §12 (grammar tests); ADR 0004; GLOSSARY.

## What to build

A block's first line decides what it is, and blocks without focus show the BuJo glyph instead of the ASCII signifier.

- **`src/signifiers.js`** (pure, `node --test`): parse a block's text into `{ signifier, priority, rest }` for the grammar `[ '*' ' ' ] [ sig ' ' ] rest`, with `sig` one of `-` `.` `x` `>` `~` `o` `!`. Dates, times, `every`, `<`, `=`, links and markers are out of scope (later slices), but the result shape must leave room for them.
  - A signifier counts only as the first character of the line, followed by a space. `.buy` and `xylophone` are notes.
  - No signifier, or `-`, is a note. A leading `- ` forces a note: `- o well` is a note whose rest is `o well`. This is the only escape; there is no backslash escape.
  - `*` before a signifier is priority (`* . call bank`). `* ` alone (no signifier after it) is a priority note.
  - Only the first line is parsed; later lines (Shift-Enter) are part of `rest`.
  - Also a pure helper to rewrite a block's signifier (`withSignifier(text, sig)`), keeping priority and rest, used by issues 02–04.
- **Rendering**: a block without focus shows a glyph in its bullet position, then the rendered markdown of `rest`: note `–`, task `•`, done `×`, migrated `›`, cancelled struck through, event `○`, idea `!`, priority `★` before the glyph. A done task is visibly muted. The glyph sits outside the sanitised markdown (built from the parse result, not from HTML in the text). The focused block still shows its raw text.
- Add `signifiers.js` to the service worker precache.

## Acceptance criteria

- [ ] Unit tests cover every signifier, priority with and without a signifier, `- ` forcing a note, signifier without a following space, multi-line text, empty text, and `withSignifier` round trips.
- [ ] `. buy milk` renders as `• buy milk`; `- o well` renders as a note `– o well`; `* . call bank` renders with `★`. Same at 390px.
- [ ] A block whose text contains HTML still renders sanitised (existing sanitiser e2e still passes).
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately (slice 02 code is on the branch).
