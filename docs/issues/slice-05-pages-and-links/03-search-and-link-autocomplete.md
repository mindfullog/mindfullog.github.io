# 03 — Search index and link autocomplete

Type: AFK
**Status:** TODO

## Parent

Slice 05 README. Reference: SPEC §4.2 (`search.js`), §8.3 (autocomplete), §8.14.

## What to build

- Vendor MiniSearch (pinned, recorded in `vendor/VERSIONS.md`, precached by the service worker).
- `search.js`: an in-memory index over page titles and block text, built on load and updated on every write; prefix + fuzzy queries.
- `[[` and `#` triggers in the existing autocomplete: page search over titles, always ending with "Create page '<query>'". `[[` auto-closes `]]` with the caret inside; accepting puts the caret after `]]`. `#` completes to `#title`, or `#[[title with spaces]]`. One undo step.

## Acceptance criteria

- [ ] Unit tests: trigger detection for `[[` and `#`, completion text for both forms, search index add/update/remove.
- [ ] Typing `Dune [[read` offers existing `reading/books`; choosing "Create page" creates the page and the link.
- [ ] `npm test` and `npm run e2e` pass.

## Blocked by

- 01-links-and-page-screen
