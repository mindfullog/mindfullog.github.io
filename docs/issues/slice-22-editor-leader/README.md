# Slice 22 — In-editor shortcut leader

Start a shortcut sequence while the caret is in a block, with a leader chosen per device. Spec: [slices.md §22](../../slices.md#22--in-editor-shortcut-leader), [SPEC §8.15](../../SPEC.md#815-keyboard-shortcuts).

## Issues

- 01-settings-and-alt-leader
- 02-other-leaders (needs 01)
- 03-macos-dead-key-check (needs 01) — HITL
- 04-show-chosen-leader (needs 01)
- 05-e2e-demo (needs 02, 04)
- 06-deploy-and-verify (needs 03, 05)

## Decision

The leader is a per-device view preference, so it lives in `localStorage` like the sidebar and fold state, not in a synced record. Key rotation clears it and the default applies again. A leader only starts the same `g·`/`n·` sequences from slice 21; it adds no actions of its own. `Alt` is matched on `event.code` (`KeyG`, `KeyN`), because Option on macOS changes `event.key`. Playwright's synthetic events never produce macOS dead keys, so whether Option+N leaves a `˜` in the textarea is checked by hand (issue 03), and that check picks the default.

## Depends on slices

- 21 Keyboard shortcuts

## Demo (acceptance test)

1. With the default leader, caret in a block, press `Alt+n` then `t`. A new task block opens at the end of today and the first block's text is unchanged.
2. In Settings → Keyboard choose `Ctrl+;`. In a block press `Ctrl+;` `g` `c`. The Calendar opens.
3. Choose `Ctrl+d`. In a block press `Ctrl+d` `n` `e`. A new event block opens.
4. Choose Off. `Alt+n` in a block does nothing. `Esc` then `n t` works.
5. Reload. The choice is kept. The `?` overlay shows the chosen leader.

Steps 1–5 automated by issue 05 (step 1 uses `Ctrl+;` if issue 03 set that as the default). The macOS dead-key check is manual, in `docs/manual-tests.md`.
