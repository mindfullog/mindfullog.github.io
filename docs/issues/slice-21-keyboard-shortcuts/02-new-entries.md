# 02 — New entries

Type: AFK
**Status:** DONE

## Parent

Slice 21 README.

## What to build

The `n·` root. The next key opens today's Journal (from any screen), appends an empty block at the end of today's page with its signifier already typed, and puts the caret after it:

| Key | Text |
|---|---|
| `t` | `. ` task |
| `p` | `* . ` priority task |
| `e` | `o ` event |
| `n` | `- ` note |
| `i` | `! ` idea |
| `h` | `= ` habit entry (habit completion opens as it does when `=` is typed) |
| `s` | `< ` scheduled; the date is typed as a phrase |

When today's page has no blocks yet, the new block is its first. The block is written like any typed block, so it syncs, undoes and exports as usual. A block left with only its signifier is handled as the editor already handles one.

## Acceptance criteria

- [x] Each of `t p e n i h s` appends one block with the text above, at the end of today, top level, caret at the end.
- [x] Works from every screen, and from the Journal scrolled to an earlier day.
- [x] Works when today's page is empty.
- [x] `n h` shows the habit completion popup.
- [x] Unit tests for the key → prefill mapping; `npm test` passes.

## Blocked by

- 01-go-sequences
