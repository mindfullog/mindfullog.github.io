# Slice 21 — Keyboard shortcuts

Go to any screen and start any kind of entry from the keyboard, and see every shortcut with `?`. Spec: [slices.md §21](../../slices.md#21--keyboard-shortcuts), [SPEC §8.15](../../SPEC.md#815-keyboard-shortcuts).

## Issues

- 01-go-sequences
- 02-new-entries (needs 01)
- 03-new-timers (needs 02)
- 04-shortcut-overlay (needs 01)
- 05-sidebar-tooltips (needs 01)
- 06-e2e-demo (needs 02–05)
- 07-deploy-and-verify (needs 06)

## Decision

The `~/diary` leader-key mechanism (`ui/static/shortcuts.js`), rewritten as an ES module with an Alpine component, and with two roots instead of one: `g·` goes to a screen and `n·` starts a new entry. One registry holds every shortcut: the two trees, the existing editor keys and the global keys. The overlay, the Help page (23), the sidebar tooltips and the in-editor leader (22) all read from it. The sequence resolver is pure (keys so far → action, pending or cancel), so it is unit tested without a DOM. A new entry always goes to the end of today's Journal page, with no new capture UI: it is the same block editor, with the signifier already typed.

## Depends on slices

- 11 Timers (for `n f` and `n m`)

## Demo (acceptance test)

1. On the Pages screen press `g c`. The Calendar opens. Press `g f`, `g h`, `g s`, `g t`, `g p`, `g j`. Each opens its screen.
2. Press `n t`. Today's Journal shows a new last block `. ` with the caret after it. Type `buy milk`, press `Esc`. The task is on today's page.
3. Repeat with `n e`, `n p`, `n n`, `n i`, `n h`, `n s`. Each block starts with its signifier.
4. Press `n f`. A new block holds `/pomo ` and the completion popup is open. Type `20 write` and Enter. A 20-minute pomodoro runs.
5. Press `g`, wait 5 seconds. The overlay closes and `c` does nothing.
6. Press `?`. The overlay lists every group. `Esc` closes it.
7. With the caret in a block, type `gn?`. The text is typed and no overlay opens.
8. Hover the Calendar sidebar item. The tooltip reads `Calendar (g c)`.

Automated by issue 06. Run on the deployed site by issue 07.
