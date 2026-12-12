# 06 — Deploy and verify

Type: AFK
**Status:** PARTIAL — deployed (sw '7bc29a9f3b1a') and demo passes on the live site; slice not marked done until 03 macOS dead-key check (HITL) is signed off

## Parent

Slice 22 README.

## What to build

Merge to `main`, which deploys to https://mindfullog.github.io/. Bump the service worker version. Run the demo against the deployed site.

## Acceptance criteria

- [x] The deployed site serves the new build.
- [x] Demo steps 1–5 pass on the deployed site.
- [ ] Slice 22 is marked `done` in `slices.md` and in the issues README.

## Blocked by

- 03-macos-dead-key-check
- 05-e2e-demo
