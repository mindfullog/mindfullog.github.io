# 06 — Full-screen overlay with Wake Lock

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9.

## What to build

A full-screen button on the timer block opens an overlay with a big countdown and the same controls. While open it holds a screen Wake Lock (if the browser supports it), re-acquired when the page becomes visible again. Closing it (button or Escape) releases the lock and returns to the inline block.

## Acceptance criteria

- [x] Full-screen opens an overlay showing the live countdown and controls.
- [x] Close and Escape return to the inline block; the timer keeps running.
- [x] Wake Lock requested on open, released on close; no error where unsupported.
- [x] Works at 390px width.

## Blocked by

- 02-timer-block
