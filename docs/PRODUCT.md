# Baby Log

Personal log for David Cho and his wife in Seoul. Feeds, wet and dirty diapers, and weight, compared with published ranges. One baby per household in the UI. English default, Korean key-aligned in `src/i18n/index.ts`. Not a store product.

Latest APK: **v1.3.5-prototype** (`versionCode` 14), [feeding-tracker-1.3.5.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.5-prototype/feeding-tracker-1.3.5.apk). That work is on `main`. Branch from `main` and open pull requests into `main`. Rules: [AGENTS.md](../AGENTS.md).

## Architecture

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` → `src/*`. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`.

Phone SQLite `feeding-tracker.db` is what screens read (`src/data/sqliteRepository.ts`). Signed-out use never calls the network. Signed-in writes go to an outbox (`src/sync/engine.ts`): pull, then push. The sync cursor is per household (`syncCursor:${householdId}`), starting at the epoch for a household the phone has not pulled. Offline edits are not overwritten. One bad outbox row does not block the rest.

Seoul project only: `https://mzcywfgoueflqorpaoil.supabase.co`. Public config is in `src/sync/config.ts` (URL, publishable key, Google web client ID). No service-role key. Authenticated RPCs: `is_member`, `create_household`, `create_invite`, `accept_invite`. Invites last 7 days. `create_invite` uses the account’s earliest household. Joining adds the user as a caregiver and does not reassign or upload the phone’s existing rows. Other memberships switch with “Restore previous data”.

Migrations already on Seoul: `20261025180000_household_sync.sql`, `20261025190000_harden_function_grants.sql`, `20261025200000_care_and_realtime.sql`. New schema is a file under `supabase/migrations/` only. Do not apply SQL on the live project.

## Themes

`src/ui/theme.ts`. Settings: System, Soft Light, Slate Dark, Amber Nightlight. System follows the phone: light is Soft Light, dark is Slate Dark. Screens use aliases (`bg`, `card`, `ink`, `feed`, `change`, `primary`).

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

## Icons

Bottle: Tabler Icons `baby-bottle` (MIT, https://github.com/tabler/tabler-icons), copied into `src/ui/icons.tsx`. Diaper: original 24-grid, 2px round-stroke briefs. Launcher, adaptive icon, and splash: `scripts/render-bottle-icon.py` on `#D98C7E`. WHO tables in `src/data/who/` are CC BY-NC-SA 3.0 IGO. The rest of the repo is MIT, Copyright 2026 David Cho.

## Charts and paging

Axis titles use `src/ui/chartAxis.tsx` so they sit clear of tick labels. Bars and bands are semi-transparent. Weight by Week: 3rd–97th is a light translucent pink from `primaryButton`, 15th–85th is a darker translucent pink, and the 3rd and 97th edges are dotted. Growth order: Weight by Week, Gain per week, one line “Gained since birth”, feed charts, diaper charts. Empty feed and diaper charts stay hidden. Daily bottle ml draws a dotted typical range from the latest known weight that day: 150–200 ml/kg/day, upper cap 1000 ml/day, legend “Typical range”, NHS/AAP note in the info control.

Home Latest activity, Feed history, Change history, and the History tab load 30 SQLite rows (`LIMIT`/`OFFSET` in `src/data/homeQueries.ts`) and the next 30 from `FlatList` `onEndReached`. Rows are memoized, keyed, and 56px (`getItemLayout`).

Ranges stay descriptive. No “too much” or “not enough”. One-line disclaimer: not medical advice.

## Release

arm64-v8a, embedded bundle, debug keystore `signing/debug.keystore`, SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Do not commit `android/` or `ios/`. Verify with `apksigner`, not `keytool`. Publish GitHub prerelease `vX.Y.Z-prototype` and asset `feeding-tracker-X.Y.Z.apk`. Bump `expo.version` and `android.versionCode` together. No emulator. David installs the APK on his phone.

```bash
CI=1 npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
# set package.json "version" back to expo.version
printf 'sdk.dir=%s\n' "$HOME/android-sdk" > android/local.properties
cd android && ./gradlew assembleRelease --no-daemon
```

Prebuild rewrites `package.json`. The checkout restores scripts, and the version line must be put back before commit.

## Test household

Henry test, baby Henry, born 2026-08-27 at 3200 g. Join code `E8677F`, expires 2026-11-08. Regenerate with `scripts/seed-henry.mjs` (publishable key and the app RPCs only). Credentials stay in gitignored `scripts/.henry-test.local`.

## Remaining work

Do not start these unless David asks.

- Breastfeeding extras: timer notification, pumping log, cluster grouping.
- Store listing, iOS, Sign in with Apple, account deletion.
- Home-screen widgets and a Live Activity for the timer.
- Length and head circumference.
- Google OAuth consent is still in Testing. Custom SMTP so the magic-link email can show a code.
- `src/ui/theme.test.ts` still expects WCAG AA contrast on the light palette. The 1.3.5 tokens were set on purpose. Do not recolor them to satisfy that test unless asked.
