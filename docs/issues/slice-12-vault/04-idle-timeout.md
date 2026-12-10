# 04 — Idle timeout

Type: AFK
**Status:** DONE

## Parent

Slice 12 README. Reference: SPEC §5.2, §4.3 (node settings in `meta`).

## What to build

Settings gains an idle timeout: 1 hour, 1 day, 7 days (default), 30 days, stored in `meta`. User input updates the session's `lastActive` at most once a minute. On load, and every minute while open, a session idle longer than the timeout is deleted and the lock screen shows.

## Acceptance criteria

- [x] The setting saves and survives a reload.
- [x] With the timeout at 1 hour, moving the clock 2 hours ahead locks the open app.
- [x] Loading after the timeout has passed shows the lock screen.

## Blocked by

- 03-lock-screen-and-log-out
