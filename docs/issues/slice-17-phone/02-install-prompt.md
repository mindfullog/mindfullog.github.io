# 02 — Install prompt

Type: AFK
**Status:** DONE

## Parent

Slice 17 README.

## What to build

Settings gets an "Install app" section. When the browser offers installation (`beforeinstallprompt`), an Install button opens the prompt. Otherwise it shows instructions: "In Chrome, open the menu and choose Install app (or Add to Home screen)." When the app already runs installed (standalone display mode), the section says so. On a phone, the section recommends installing so the data is kept.

## Acceptance criteria

- [x] With a deferred `beforeinstallprompt`, the Install button calls `prompt()` and hides after the choice.
- [x] Without it, the instructions show.
- [x] In standalone display mode, the section says the app is installed.

## Blocked by

None - can start immediately.
