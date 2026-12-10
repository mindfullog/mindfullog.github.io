# 07 — Timer settings

Type: AFK
**Status:** DONE

## Parent

Slice 11 README. Reference: SPEC §8.9, §4.3 (node settings in `meta`, not synced).

## What to build

Settings gains a Timers section: focus, break and long-break minutes, auto-start next phase, and default meditation minutes. Values are node settings (stored in `meta`, never synced). `/pomo` and `/med` without minutes use them.

## Acceptance criteria

- [x] Settings shows and saves the five values; they survive a reload.
- [x] `/pomo` with no minutes uses the focus setting; `/med` with no minutes uses the meditation setting.
- [x] Break lengths follow the settings; auto-start off makes the next phase wait for a start tap.

## Blocked by

- 03-pomodoro-cycle
- 04-meditation-write-back
