# Baby Log

Personal log for David Cho and his wife in Seoul. Log feeds, wet and dirty diapers, and weight, and compare them with published ranges. One baby per household in the UI. English default, Korean key-aligned in `src/i18n/index.ts`. Not a store product.

**1.3.5** (`versionCode` 14) on branch `cursor/home-feed-change-cb6e`. PR #4 is unmerged (base `cursor/feeding-tracker-prototype-4b21`). APK: [feeding-tracker-1.3.5.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.5-prototype/feeding-tracker-1.3.5.apk). Rules: [AGENTS.md](../AGENTS.md).

## Themes

`src/ui/theme.ts`. Settings offers System, Soft Light, Slate Dark, and Amber Nightlight. System follows the phone: light is Soft Light, dark is Slate Dark.

| Token | Soft Light | Slate Dark | Amber Nightlight |
| --- | --- | --- | --- |
| bg | #F2EFE9 | #333945 | #1F1A17 |
| surface | #FAFAFC | #3E4554 | #2D2520 |
| surfaceElevated | #E8E4DC | #4A5263 | #3B312B |
| text | #3A3F50 | #F2E8D5 | #F2E3D5 |
| secondary | #7E8394 | #B0B7C6 | #A8988B |
| inverse | #F2EFE9 | #333945 | #1F1A17 |
| border | #DDD8CF | #454D5D | #3D332C |
| subtle | #EBE7E0 | #3B4250 | #2B231D |
| primaryButton | #D98C7E | #E4AEB1 | #E69A5E |
| feeding | #7D9BC4 | #B6CCE1 | #DBB370 |
| diaper | #7A9E78 | #BFD8B8 | #9AA072 |

Screens keep the old names (`bg`, `card`, `ink`, `feed`, `change`, `primary`). Those aliases point at the tokens above.

## Icons

The bottle is Tabler Icons `baby-bottle` (MIT, https://github.com/tabler/tabler-icons), copied into `src/ui/icons.tsx`. The diaper is an original 24-grid, 2px round-stroke briefs icon in that style. Launcher, adaptive icon, and splash are the same bottle outline on `#D98C7E`, from `scripts/render-bottle-icon.py`.

## History paging

Home Latest activity, Feed history, Change history, and the History tab each load 30 rows from SQLite (`LIMIT`/`OFFSET` in `src/data/homeQueries.ts`) and the next 30 from `FlatList` `onEndReached`. Rows are memoized, keyed, and 56px tall (`getItemLayout`).

## Stack

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` → `src/*`. Phone SQLite `feeding-tracker.db` is what screens read. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`.

## Decisions

- Seoul only: `https://mzcywfgoueflqorpaoil.supabase.co`. No service-role key. Do not apply SQL on the live project.
- Ranges stay descriptive. No “too much” or “not enough”. One-line not-medical-advice disclaimer. Daily bottle ml draws a typical range of 150–200 ml/kg/day from the latest known weight, capped at 1000 ml/day (NHS/AAP), in the chart info control.
- Joining a household does not reassign or upload the phone’s existing rows. The sync cursor is per household (`syncCursor:${householdId}`).
- No emulator. Same debug keystore (`signing/debug.keystore`, SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`).
- WHO tables are CC BY-NC-SA 3.0 IGO. The rest of the repo is MIT, Copyright 2026 David Cho. The Tabler bottle path is MIT.

## Test household

Henry test, baby Henry, born 2026-08-27 at 3200 g. Join code `E8677F`, expires 2026-11-08. Regenerate with `scripts/seed-henry.mjs` (publishable key only). Credentials stay in gitignored `scripts/.henry-test.local`.

## Release

```bash
CI=1 npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
# set package.json version back to the app version
cd android && ./gradlew assembleRelease --no-daemon
```

Do not commit `android/` or `ios/`. Asset `feeding-tracker-X.Y.Z.apk`, prerelease `vX.Y.Z-prototype`, arm64-v8a, embedded bundle.

## Next

Custom SMTP, Google consent verification, iOS, store listing. Do not start those unless asked.
