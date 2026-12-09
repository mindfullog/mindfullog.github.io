# 06 — `@context` and `+project` markers

Type: AFK
**Status:** TODO

## Parent

Slice 05 README. Reference: SPEC §8.1 (Tasks), §8.2 (Markers), §8.14.

## What to build

`@context` and `+project` in block text are parsed and rendered as markers. Clicking one opens the Tasks screen filtered by it. The Tasks screen has a filter control listing the markers in open tasks; the filter is part of the route so it survives reload.

## Acceptance criteria

- [ ] Unit tests: marker parsing (start of line or after space; not emails like `a@b.c`), filtering tasks.
- [ ] Tasks screen filtered by `@home` shows only tasks with `@home`; clearing the filter shows all.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

None - can start immediately.
