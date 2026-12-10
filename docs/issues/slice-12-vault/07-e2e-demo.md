# 07 — E2E demo

Type: AFK
**Status:** DONE

## Parent

Slice 12 README.

## What to build

`e2e/slice-12.spec.js` runs demo steps 1–6 at desktop and 390px width. Every other spec completes setup through a shared fixture so it keeps running against a vaulted node.

## Acceptance criteria

- [x] Demo steps 1–6 pass in both Playwright projects.
- [x] The full e2e suite and `npm test` pass.

## Blocked by

- 01–06
