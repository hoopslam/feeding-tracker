# Baby Log handoff

Start here. Product detail is in [PRODUCT.md](PRODUCT.md). Working rules are in [AGENTS.md](../AGENTS.md).

## Current state

v1.3.23, `versionCode` 32. Signed arm64 APK: [feeding-tracker-1.3.23.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.23-prototype/feeding-tracker-1.3.23.apk), prerelease `v1.3.23-prototype`. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`. English default, Korean key-aligned in `src/i18n/index.ts`. Personal sideload, not a store app. PR #5 is merged to `main`. Day is Sky & Sunshine again. Night stays Midnight Cream.

## Architecture

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` maps to `src/*`.

SQLite `feeding-tracker.db` on the phone is the source of truth (`src/data/sqliteRepository.ts`). Screens go through `src/data/repository.ts`. Signed-out use never calls the network.

Signed-in writes go to an outbox, then `src/sync/engine.ts` pulls and pushes. The cursor is per household (`syncCursor:${householdId}`). Offline edits are not overwritten. One bad outbox row does not block the rest. A paired auto-end (sleep then feed, or feed then sleep) is one SQLite transaction, and the outbox keeps that order after the baby row.

Sync target is the Seoul Supabase project `mzcywfgoueflqorpaoil`: `https://mzcywfgoueflqorpaoil.supabase.co`. Public URL, publishable key, and Google web client ID are in `src/sync/config.ts`.

## Screens and decisions

Home, Logs, Data, and Care are the tabs. Settings is the gear.

Home has Feed, Change, and Sleep tabs. A tap only selects the tab. The last tab is `homeTab`; a new phone starts on Feed. Feed shows Left, Right, and Bottle, all in the feed color. Change shows Log. Sleep shows Start. A running timer sits in that tab's action area, not in a card at the top. The list is the five newest rows of the selected type. Below that is that tab's 7-day chart and the weight card.

Auto-end: starting a feed or logging a change ends a running sleep, then saves the new row. Starting sleep ends a running breast or bottle first. A bottle keeps the ml on the timer. A diaper change does not end a feed. Switch side ends the open breastfeed and starts a new record on the other side. On launch, an extra open breast, bottle, or sleep is closed so only the newest of each stays open. Live timers share one one-second clock. It pauses when nothing is running and when the app is in the background. Elapsed time is the clock minus the saved start.

Day charts (feed ml, changes, sleep hours) have no typical-range bands or reference lines. The info text describes the bars. Weight by Week and Height by Week keep the WHO percentile bands. Word ranges descriptively. Do not say "too much" or "not enough". The not-medical-advice line stays.

Data opens with a card titled with the baby's name: birth date, birth weight, age, latest weight, gain since birth when a weigh-in exists, and a height row (latest height, or a dash). The last 7 days also show average time between feeds, average time between changes, and average awake time between sleeps, or a dash when there is no pair. Feed and change averages skip a gap that crosses a day with no log of that kind, and they drop a gap longer than 12 hours. Awake time is the previous sleep's end to the next sleep's start, with the same empty-day skip. Add weight sits beside the weight. Add height sits at the right of the height row. The weight chart card matches Home, including Add weight. The height chart card has Add height inside it. Each chart has an Entries link. A row opens the existing edit screen, which changes the value and date or deletes after confirm. Saves update SQLite and the outbox, then the charts and stats reload. The three day charts and the 24-hour clock follow.

Care is two cards. Each list scrolls inside the card, about 360dp tall. One is the KDCA 2025 immunization schedule (age headers and dose rows, no checkboxes). The other is CDC Learn the Signs. Act Early. (2022) milestones, with a note that these are typical ages and not medical advice. Upcoming, the calendar, and to-dos are not on the screen. Stored vaccine and to-do rows are left as they are. Settings can still schedule a local reminder the day before a stored date.

Themes are Day and Night only. The sun/moon control is only in the Settings header. Night is the default when nothing is saved. Day is Sky & Sunshine: background `#EEF7FF`, cards `#FFFFFF`, primary `#6FB7F2`, sun `#FFD966`, text `#263445`, muted `#4A6278`, feed `#FF9EAD`, change `#8FD9A8`, sleep `#A99BFF`. Day has no cream or mint cards. Night is Midnight Cream: background `#141C38`, primary cards `#212B52`, secondary cards cream `#F6E9C8` with dark text `#2A2A3A`, moon `#FFD966`, text `#FFF4DC`, subtext `#C9C3A8`, feed `#FFB86B`, change `#7EE0B5`, sleep `#9FB0FF`. Home cards stay navy at night. Stats, Care, and the Data summary cards use the cream surface at night. Labels on yellow and the category fills are dark `#2A2A3A`. The launcher, adaptive icon, and splash background are the Day sleep color `#A99BFF`, with the bottle in light gray `#EEEEF3`, centered in the safe zone.

## Migrations applied

Already on Seoul: `20261025180000_household_sync.sql`, `20261025190000_harden_function_grants.sql`, `20261025200000_care_and_realtime.sql`, `20261107084156_sleep_sessions.sql`, and `20261110233000_heights.sql`. Sleep and height were applied on 2026-11-11 with David's approval. Do not run more SQL. If a new migration is required, add the file only and tell David.

## Build and release

arm64-v8a release APK, embedded bundle, signed with `signing/debug.keystore`. SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Verify with `apksigner`, not `keytool`. Do not commit `android/` or `ios/`. Do not replace the keystore. Publish a GitHub prerelease `vX.Y.Z-prototype` and asset `feeding-tracker-X.Y.Z.apk`. Bump `expo.version` and `android.versionCode` together. Do not delete release tags. David installs the APK on his phone. Do not use the emulator as the test gate.

```bash
CI=1 npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
# set package.json "version" back to expo.version
printf 'sdk.dir=%s\n' "$HOME/android-sdk" > android/local.properties
cd android && ./gradlew assembleRelease --no-daemon
```

Prebuild rewrites `package.json`. The checkout restores scripts, and the version line must be put back before commit.

## Security

No service-role key in the repo. Authenticated RPCs only: `is_member`, `create_household`, `create_invite`, `accept_invite`. Invites last 7 days. Joining adds a caregiver and does not upload the phone's existing rows. The debug keystore is for personal sideloading, not a Play upload key. Do not print household credentials. The Henry test join code `E8677F` expired 2026-11-08. Regenerate with `scripts/seed-henry.mjs` if asked. Credentials stay in gitignored `scripts/.henry-test.local`.

## Open ideas

Do not build these unless David asks.

- Sleep backdating. The Sleep screen can already add a past sleep and edit its start and end. A smoother way to backdate from Home is not built.
- Monetization, only if the app gains traction: a small ad near the tab bar, and a paywall for partner sync and data export.
- Also later, listed in [PRODUCT.md](PRODUCT.md): breastfeeding extras, a store listing, Sign in with Apple, account deletion, widgets, head circumference.

## Where to start

Read this file, then [AGENTS.md](../AGENTS.md). Branch from `main` and open pull requests into `main`. Do only what was asked. SQLite on the phone stays the source of truth. Do not apply live SQL.
