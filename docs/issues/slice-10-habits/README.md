# Slice 10 — Habits

Track habits by writing `=` lines. Spec: [slices.md §10](../../slices.md#10--habits), [SPEC.md](../../SPEC.md) §8.8 (Habits), §8.10 (today's header), §8.11 (Properties).

## Issues

- 01-properties
- 02-habit-entries (needs 01)
- 03-habit-autocomplete (needs 02)
- 04-habit-chips (needs 02)
- 05-habit-stats (needs 02)
- 06-habits-dashboard (needs 05)
- 07-e2e-demo (needs 01–06)
- 08-deploy-and-verify (needs 07)

## Depends on slices

- 05 Pages and links

## Demo (acceptance test)

1. Create `habits/water` with `type:: quantified`, `params:: amount ml` and `goal:: 2000`.
2. Log `= water 250` three times today. The dashboard shows 750 for the day and the goal line.
3. Create `habits/read` as boolean. Its chip shows in today's header. Tap it, and `= read` is inserted.
4. `= workout 60x10` on a two-param habit charts volume 600.
5. `= unknownhabit` shows the warning and the "Create habit" button.

Automated by issue 07. Run on the deployed site by issue 08.
