# Slice 08 — Migration

The daily and monthly BuJo migration ritual. Spec: [slices.md §08](../../slices.md#08--migration), [SPEC.md](../../SPEC.md) §8.5 (migration, scheduling), §8.6 (daily and monthly migration), §8.10 (Start day).

## Issues

- 01-migrate-plan
- 02-open-from-earlier-panel (needs 01)
- 03-untyped-recent (needs 02)
- 04-monthly-panel (needs 02)
- 05-start-day (needs 04)
- 06-e2e-demo (needs 01–05)
- 07-deploy-and-verify (needs 06)

## Depends on slices

- 07 Future log and month pages

## Demo (acceptance test)

1. With a fixed system date: leave 2 tasks open yesterday, then open today.
2. The panel lists both. Migrate one: the original shows `›`, and today has a copy with its open children.
3. Schedule the other to the next month: the chip opens straight away.
4. An untyped line from 3 days ago is listed. Make it a task.
5. Move the date to the 1st of the next month. The month page lists last month's open goals, and Start day offers the month migration.

Automated by issue 06. Run on the deployed site by issue 07.
