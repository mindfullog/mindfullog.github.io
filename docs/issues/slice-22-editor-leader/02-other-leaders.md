# 02 — `Ctrl+;` and `Ctrl+d` leaders

Type: AFK
**Status:** DONE

## Parent

Slice 22 README.

## What to build

Two more options in the radio group. Both are a single leader followed by the root, so a sequence is three keys:

- `Ctrl+;` then `g`/`n` then the action key
- `Ctrl+d` then `g`/`n` then the action key, as in `~/diary`. While chosen, `Ctrl+d` in a block no longer deletes forward (macOS) or bookmarks the page (Windows, Linux); the option's label says so.

After the leader, the overlay shows the two roots; after the root it shows that root's children.

## Acceptance criteria

- [x] `Ctrl+;` `g` `c` in a block opens the Calendar.
- [x] `Ctrl+d` `n` `e` in a block appends an event block.
- [x] The overlay after the leader lists `g` Go and `n` New.
- [x] The `Ctrl+d` option shows the trade-off in its label.
- [x] Unit tests cover both leaders; `npm test` passes.

## Blocked by

- 01-settings-and-alt-leader
