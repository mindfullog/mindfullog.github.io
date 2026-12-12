# 03 — macOS dead-key check

Type: HITL
**Status:** TODO — HITL

## Parent

Slice 22 README.

## What to build

On a Mac with a physical keyboard, in Chrome and Safari, check the `Alt+g/n` leader inside a block. Option+N is a dead key (`˜`) on the US layout and Option+G types `©`. Playwright cannot produce dead keys, so this is done by hand.

Record the check in `docs/manual-tests.md`. If either browser leaves a `˜` or `©` in the block, or the next key is combined into `ñ`, change the default to `Ctrl+;` and update SPEC §8.15 and the slice README.

## Acceptance criteria

- [ ] Checked in Chrome and Safari on macOS: `Option+n` `t` and `Option+g` `c` in a block, with the block text before and after noted.
- [ ] The result and the chosen default are written in `docs/manual-tests.md`.
- [ ] If the check fails: the default is `Ctrl+;`, and SPEC §8.15 and 22-05's step 1 say so.

## Blocked by

- 01-settings-and-alt-leader
