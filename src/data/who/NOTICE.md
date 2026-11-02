# WHO Child Growth Standards data

The JSON files in this folder are transcribed from the World Health Organization
Child Growth Standards:

- `wfa-male.json`, `wfa-female.json` — weight-for-age LMS parameters (L, M, S)
  for completed days 0 through 730, from the expanded z-score tables.
- `velocity-0-60.json` — empirical weight-velocity centiles (g/day) from birth
  to 60 days, by sex and birth-weight group.
- `velocity-1mo.json` — published centiles from the 1-month weight-increment
  tables. The app converts those gram increments to g/day.

Source pages and file URLs are listed in `src/domain/sources.ts`.
The files were downloaded and transcribed on 25 October 2026.

These tables are WHO material, © World Health Organization, used under
[CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/).
ShareAlike applies to this folder even though the rest of the repository is MIT.

The percentile and velocity calculations in `src/domain/lms.ts` and
`src/domain/who.ts` are this project's own. They are not WHO Anthro software,
and WHO does not endorse this app.

WHO's extended-tail adjustment beyond ±3 SD is not applied. The app labels
those measurements as below the 3rd or above the 97th percentile.
