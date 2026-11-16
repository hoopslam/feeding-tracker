# Agent notes

Read [docs/HANDOFF.md](docs/HANDOFF.md) first, then [docs/PRODUCT.md](docs/PRODUCT.md), before changing Baby Log.

Current APK: **v1.3.28-prototype**, `versionCode` 37. Branch from `main`. Open pull requests into `main`. Sleep migration `supabase/migrations/20261107084156_sleep_sessions.sql` and height migration `supabase/migrations/20261110233000_heights.sql` were applied on Seoul on 2026-11-11 with David's approval. Do not apply more SQL from the agent.

## Working rules

- Token budget is limited. Do only what David asked. No unrequested tests, verification passes, screenshots, refactors, or extras; ask first if something extra seems needed.
- Update `docs/HANDOFF.md` and `docs/PRODUCT.md` in the same pull request as any feature or product decision.
- Keep the Android package `com.hoopslam.feedingtracker` and the URL scheme `feedinglog`.
- Keep `signing/debug.keystore`. Do not commit `android/` or `ios/`. After `expo prebuild`, restore the `package.json` scripts and the version.
- SQLite on the phone is the screen source of truth. History lists page 30 rows (`src/domain/paging.ts`) through FlatList `onEndReached`. Home shows the active tab's five newest rows and does not page. The last tab is the `homeTab` setting.
- Themes are Day and Night only (`src/ui/theme.ts`). The sun/moon control is only in the Settings header. Night is the default when nothing is saved. `migrateTheme` keeps an explicit Day/Night choice and the older light/system and dark/amber mappings. The launcher background is `#6BA37C` with the cream bottle. Icons are Lucide (`lucide-react-native` in `src/ui/icons.tsx`) except Change, which uses Tabler Icons `diaper` (MIT, https://github.com/tabler/tabler-icons) as one inline SVG. Do not add another icon set.
- The bottle icon is Tabler `baby-bottle` (MIT). The diaper icon is original. Keep the README attribution when either changes.
- Word ranges descriptively. Keep the one-line not-medical-advice disclaimer. Leave “too much” and “not enough” out of the copy.
- English is the default UI language. Korean strings live in `src/i18n/index.ts` and stay key-aligned with the Korean source object.
- The Supabase URL, publishable key, and Google web client ID are public. Do not put a service-role key or the Android OAuth client into the repo.
- Do not apply SQL to the live Seoul project. Add a migration under `supabase/migrations/` and leave applying it to David.
- Do not use the Android emulator as the test gate. David installs release APKs on his phone.
- Release APKs are arm64-v8a, embed the JavaScript bundle, use the stable debug key, and ship as GitHub prereleases.
- Henry test household join code `E8677F` expires 2026-11-08. Regenerate with `scripts/seed-henry.mjs`.
