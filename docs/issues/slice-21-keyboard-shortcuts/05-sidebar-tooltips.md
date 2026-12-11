# 05 — Sidebar tooltips

Type: AFK
**Status:** TODO

## Parent

Slice 21 README.

## What to build

Each sidebar screen item shows its sequence in its tooltip, read from the registry: `Calendar (g c)`, `Journal (g j)` and so on. A screen without a shortcut keeps its plain label.

## Acceptance criteria

- [ ] Every sidebar item with a `g·` shortcut has `title="<Screen> (g <key>)"`.
- [ ] The tooltips change when the registry changes, with no second copy of the keys in the HTML.

## Blocked by

- 01-go-sequences
