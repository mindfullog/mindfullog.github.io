# 08 — E2E demo

Type: AFK
**Status:** DONE

## Parent

Slice 13 README.

## What to build

`e2e/slice-13.spec.js` automates the demo with two (or three) browser contexts, signalling through a local Nostr relay (NIP-01 subset) that Playwright starts. Manual checklist items that Playwright cannot cover go into `docs/manual-tests.md`.

## Acceptance criteria

- [x] Demo steps 1–6 pass in Playwright, or are listed as manual with a reason.
- [x] `npm test` and `npm run e2e` pass.

## Blocked by

- 01–07
