# Slice 11 — Timers

Pomodoro and meditation run inside the journal. Spec: [slices.md §11](../../slices.md#11--timers), [SPEC.md](../../SPEC.md) §8.9 (Pomodoro and meditation), §7.2 (`timer` on a block), §4.3 (node settings).

## Issues

- 01-timer-state
- 02-timer-block (needs 01)
- 03-pomodoro-cycle (needs 02)
- 04-meditation-write-back (needs 02)
- 05-one-of-each-kind (needs 02)
- 06-full-screen-overlay (needs 02)
- 07-timer-settings (needs 03, 04)
- 08-e2e-demo (needs 01–07)
- 09-deploy-and-verify (needs 08)

## Depends on slices

- 10 Habits

## Demo (acceptance test)

1. `/pomo 1 write spec`. A countdown runs inline. Keep typing other blocks while it runs.
2. Reload in the middle of the countdown. It resumes with the correct remaining time.
3. Open full screen, then close it again.
4. At the end, confirm the intention. Both blocks appear, and the habit dashboard counts 1.
5. Start a second `/pomo`. A prompt appears before the first is stopped.
6. `/med 1` completes on its own and writes its two blocks.

Automated by issue 08. Run on the deployed site by issue 09.
