# Baby Log

A phone log for one baby’s feeds, diapers, weights, and care. It is a prototype for Expo Go or a development build, for personal sideload rather than a store release.

The handoff for agents and engineers is [docs/PRODUCT.md](docs/PRODUCT.md). Working rules are in [AGENTS.md](AGENTS.md). Update `docs/PRODUCT.md` in the same pull request as any feature or product decision.

The in-app baby bottle is Tabler Icons' `baby-bottle` outline (MIT, https://github.com/tabler/tabler-icons). The diaper icon is original, drawn in that same 24-grid 2px stroke style.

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

The Android package is `com.hoopslam.feedingtracker`. A release APK does not need Metro or an Expo account. It embeds the JavaScript bundle and is signed with the debug keystore in `signing/` so an update installs over the existing app and keeps the on-phone database. That keystore is for prototype sideloading only. See `signing/README.md`. The native project is generated, not committed:

```bash
npx expo prebuild --platform android
cd android && ./gradlew assembleRelease
```

`expo-build-properties` limits the APK to `arm64-v8a`. `plugins/withReleaseDebugSigning.js` copies `signing/debug.keystore` into the generated project and points the release build type at it. Do not replace that keystore: a different key forces an uninstall, and the uninstall deletes the log. The APK is `android/app/build/outputs/apk/release/app-release.apk`. Install it on an arm64 phone. It runs offline after that.

## What you can do

- Save a baby: name, sex, birth date, and birth weight.
- Start a left or right feed. The timer stores the start time, so leaving the app or killing it does not lose the elapsed time. Switch sides, pause, or set the start with the device time picker, then stop and save.
- Log a bottle in ml, breast milk or formula, and edit or delete any entry. Add a past feed by hand.
- Home shows time since the last feed, the side it ended on, today’s count and bottle ml, a running timer, and published ranges for this age and weight.
- History groups feeds and diapers by day: count, bottle ml, minutes per side, average gap between starts, wet diapers, and poops.
- Pee, Poop, and Both sit next to the feed buttons. Each saves the time. A note and a poop color are optional. Red, black, and white show a short note to ask a pediatrician, from the AAP stool-color page. Yellow, green, and brown do not. Diaper rows can be edited or deleted like feeds.
- Home and Growth show wet diapers per day, with a light band at 6 or more from day 5 of life (AAP and CDC). Poops per day are a bar chart with no typical band, because the range varies.
- Weights sit on WHO weight-for-age curves (3rd, 15th, 50th, 85th, 97th). The growth screen also shows percent change from birth weight, days to get back to birth weight, and g/day when two weigh-ins are at least 5 days apart.
- Two parents can share one household. Sign-in is Google or an email link that opens back in the app. A 6-digit code still works if the email includes one. The first phone uploads its existing log. Invite sends a one-time code and a `feedinglog://` link through the system share sheet. SQLite stays the source of truth, including when nobody is signed in. New writes sync on their own when the phone is online. Realtime, opening the app, reconnecting, and pull-to-refresh on Home bring in the other phone's changes.
- Care lists the KDCA 2025 immunization schedule for 0–24 months, dated from the birth date, plus custom to-dos. Done doses and to-dos sync with the household. Settings can turn on a local reminder at 9:00 the day before each date.

The ranges are descriptions from the cited pages. The app does not say a number is too much or not enough.

## Checks

```bash
npm test
npm run typecheck
```

`npm test` covers the LMS z-score math (against WHO table rows at days 0, 30, 60, and 365), percent change from birth weight, days to regain birth weight, and daily gain.

## Data

Feeds, diapers, weights, care items, the baby, and settings are in a SQLite file on the phone (`feeding-tracker.db`) through `src/data/repository.ts`. Screens talk to that interface.

When someone signs in, an outbox of pending writes syncs to the Seoul Supabase project. A local write flushes that outbox when the phone is online, with retry and backoff. Pulls use a cursor. Realtime on the household, returning to the app, reconnecting, and pull-to-refresh on Home run a pull. The newer `updated_at` wins. Apply `supabase/migrations/20261025180000_household_sync.sql`, `supabase/migrations/20261025190000_harden_function_grants.sql`, and `supabase/migrations/20261025200000_care_and_realtime.sql` before using Care or diaper sync. That last file adds vaccine records, to-dos, and diapers, and puts them in the realtime publication. The public URL and publishable key are in `.env.example`. Google sign-in reads the public web client ID from `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` in `.env.production` and the Expo app config.

## Reference data

WHO weight-for-age LMS rows for days 0–730, and the velocity tables, are in `src/data/who/`. The percentile math is in `src/domain/lms.ts`. It is not WHO Anthro software. The WHO files are CC BY-NC-SA 3.0 IGO; the rest of this repository is MIT. See `src/data/who/NOTICE.md` and the in-app Sources screen.

Feeding amounts are transcribed from CDC and AAP pages. The Sources screen lists each URL.

## Deferred

- Store listing, Sign in with Apple, and account deletion
- Home screen widgets and a Live Activity for the timer
- Length, head circumference, and anything beyond weight-for-age
