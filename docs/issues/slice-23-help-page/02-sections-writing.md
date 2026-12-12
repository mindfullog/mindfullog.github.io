# 02 — Sections: writing

Type: AFK
**Status:** PARTIAL — examples checked against the rendering code, not by hand in the running app (left to 06); `/contact` left out because it is not built yet

## Parent

Slice 23 README.

## What to build

Write the Help sections `getting-started`, `signifiers`, `slash-commands` and `dates`. Each section explains what the feature is for and how to use it, in the words of SPEC and GLOSSARY.md, with 1–3 examples showing the typed text next to how it renders (glyph, chip, view).

Covers: the vault and passphrase, pairing a device; every signifier `- . x > < ~ o ! = *` with its `/` alias; every slash command (`/task` … `/idea`, `/pomo`, `/med`, `/date`, `/future`, `/move`, `/habit`, `/contact`, `/review`, `/audit`); date phrases and custom formats, scheduling with `<`, time ranges, recurrence with `every …`, and routines.

## Acceptance criteria

- [x] Each section listed above is written, with at least one example.
- [ ] Every example renders the way the app actually renders it (checked against the running app).
- [x] Terms match GLOSSARY.md.
- [x] Readable at 390px width.

## Blocked by

- 01-help-screen
