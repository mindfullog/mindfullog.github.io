# Opening the app focuses a free entry on today's page

Type: AFK
**Status:** TODO

## What to build

Whenever the app opens on today's journal, the caret is in an empty entry after the last top-level block, so typing starts straight away. Today that only happens on the first open of the day (start day, SPEC §8.10) or when the page is empty.

The one-line change (focus a new empty entry whenever the page is today, not only on start day) works, but it breaks 28 e2e tests: they count blocks after a reload and expect only the saved ones. Those tests need a helper that ignores the trailing empty entry, or they need to assert on stored texts, and SPEC §8.10 needs updating to say that every open, not only start day, adds the entry.

## Acceptance criteria

- [ ] Reloading on a day with entries focuses an empty entry after the last one; typing goes there.
- [ ] The empty entry is not saved unless typed into, and is dropped when focus moves on (as now).
- [ ] SPEC §8.10 describes the new behaviour.
- [ ] The whole e2e suite passes.

## Blocked by

None - can start immediately.
