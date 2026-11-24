# Baby Log

A phone log for one baby’s feeds, diapers, sleep, weights, and care. Personal sideload, not a store release. Latest APK: v1.3.33-prototype (`versionCode` 42).

Start with [docs/HANDOFF.md](docs/HANDOFF.md). Product detail is in [docs/PRODUCT.md](docs/PRODUCT.md). Working rules are in [AGENTS.md](AGENTS.md). Update `docs/HANDOFF.md` and `docs/PRODUCT.md` in the same pull request as any feature or product decision. Branch from `main` and open pull requests into `main`.

In-app icons are Lucide (`lucide-react-native`), except Tabler `diaper`, `baby-bottle`, and `zzz` (MIT, https://github.com/tabler/tabler-icons). The launcher artwork is still the bottle outline.

English is the default language. Korean is in Settings. A language already saved on the phone is kept.

## Run it

1. Install Node.js 22 or newer.
2. Install dependencies:

   ```bash
   npm install
   ```

3. Start the dev server:

   ```bash
   npx expo start
   ```

4. Install Expo Go for SDK 58 on the phone, sign in to the same Expo account in the terminal (`npx expo login`) and in Expo Go, then scan the QR code. The phone and the computer need to be on the same network.

SDK 58 shipped in October 2026. If the App Store or Play Store copy of Expo Go is still on SDK 57, it will refuse this project. Update Expo Go, or make a development build with `npx expo run:ios` / `npx expo run:android` (a local native toolchain) or EAS.

The web build is useful for a quick look, including the chart:

```bash
npx expo start --web
```

`expo-sqlite` on web needs the cross-origin headers in `metro.config.js`. A phone build does not.

## Android sideload

The Android package is `com.hoopslam.feedingtracker`. A release APK does not need Metro or an Expo account. It embeds the JavaScript bundle and is signed with the debug keystore in `signing/` so an update installs over the existing app and keeps the on-phone database. That keystore is for personal sideloading only. See `signing/README.md`. The native project is generated, not committed. Full release steps, including restoring `package.json` after prebuild, are in [docs/HANDOFF.md](docs/HANDOFF.md).

```bash
CI=1 npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
cd android && ./gradlew assembleRelease
```

`expo-build-properties` limits the APK to `arm64-v8a`. `plugins/withReleaseDebugSigning.js` copies `signing/debug.keystore` into the generated project and points the release build type at it. Do not replace that keystore: a different key forces an uninstall, and the uninstall deletes the log. The APK is `android/app/build/outputs/apk/release/app-release.apk`. Install it on an arm64 phone. It runs offline after that.

## What you can do

Home has folder tabs for Feed, Change, and Sleep. Feed shows Left, Right, and Bottle. Change has Log. Sleep has Start. A running timer sits in that tab's action area. The five newest rows of that type, that tab's 7-day chart, and a weight card follow. Data opens with a Stats card, then the same weight chart, the three day charts, and a 24-hour clock. Care has two scrolling cards: the KDCA 2025 schedule and CDC milestones. Data chart cards open weight and height entries for edit or delete. Two parents share one household from Settings. The product details, themes, and chart rules are in [docs/HANDOFF.md](docs/HANDOFF.md) and [docs/PRODUCT.md](docs/PRODUCT.md).

The ranges are descriptions from the cited pages. The app does not say a number is too much or not enough.

## Checks

```bash
npm test
npm run typecheck
```

`npm test` covers the LMS z-score math (against WHO table rows at days 0, 30, 60, and 365), percent change from birth weight, days to regain birth weight, and daily gain.

## Data

Feeds, diapers, weights, care items, the baby, and settings are in a SQLite file on the phone (`feeding-tracker.db`) through `src/data/repository.ts`. Screens talk to that interface.

When someone signs in, an outbox of pending writes syncs to the Seoul Supabase project. A local write flushes that outbox when the phone is online, with retry and backoff. Each household has its own pull cursor. Realtime on the household, returning to the app, reconnecting, and pull-to-refresh on Home run a pull. The newer `updated_at` wins. The household, grant, care, sleep, and height migrations are already applied. Sleep `supabase/migrations/20261107084156_sleep_sessions.sql` and height `supabase/migrations/20261110233000_heights.sql` were applied on 2026-11-11. Do not run SQL on the live project. Public URL, publishable key, and Google web client ID are in `src/sync/config.ts`.

## Reference data

WHO weight-for-age LMS rows for days 0–730, and the velocity tables, are in `src/data/who/`. The percentile math is in `src/domain/lms.ts`. It is not WHO Anthro software. The WHO files are CC BY-NC-SA 3.0 IGO; the rest of this repository is MIT. See `src/data/who/NOTICE.md` and the in-app Sources screen.

Feeding amounts are transcribed from CDC and AAP pages. The Sources screen lists each URL.

## Deferred

See [docs/HANDOFF.md](docs/HANDOFF.md) for open ideas, including sleep backdating and monetization, and Remaining work in [docs/PRODUCT.md](docs/PRODUCT.md). Height logging is already in the app. Head circumference is not.
