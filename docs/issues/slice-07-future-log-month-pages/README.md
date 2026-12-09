# Slice 07 — Future log and month pages

Plan beyond this month, BuJo-style. Spec: [slices.md §07](../../slices.md#07--future-log-and-month-pages), [SPEC.md](../../SPEC.md) §7.2 (page kinds), §8.1 (Future Log), §8.2 (`<`), §8.4, §8.5 (scheduling), §8.6 (monthly goals), §8.13 (`/goal`).

## Issues

- 01-schedule-signifier
- 02-month-and-future-pages (needs 01)
- 03-future-log-screen (needs 02)
- 04-goal-action
- 05-e2e-demo (needs 01–04)
- 06-deploy-and-verify (needs 05)

## Depends on slices

- 06 Dates, events and calendar

## Demo (acceptance test)

1. Type `< 2027 Mar call bank` on today's page. The Future Log for 2027 shows it under March.
2. Type a block directly in the Future Log, under "this year, no month". It is stored on `future/2027`.
3. `/goal read 2 books` appears on the current month page.
4. Open the month page for March 2027. The scheduled block is listed.

Automated by issue 05. Run on the deployed site by issue 06.
