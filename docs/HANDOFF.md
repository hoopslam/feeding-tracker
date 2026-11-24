# Baby Log handoff

Start here. Product detail is in [PRODUCT.md](PRODUCT.md). Working rules are in [AGENTS.md](../AGENTS.md).

## Current state

v1.3.38, `versionCode` 47. Signed arm64 APK: [feeding-tracker-1.3.38.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.38-prototype/feeding-tracker-1.3.38.apk), prerelease `v1.3.38-prototype`. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`. English default, Korean key-aligned in `src/i18n/index.ts`. Personal sideload, not a store app. PRs #5 and #6 are merged to `main` (PR #6 merge `6964f23`, Nov 17, 2026). Branch new work from `main`. Day is Warm Cream. Night is Midnight Amber.

## Architecture

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` maps to `src/*`.

SQLite `feeding-tracker.db` on the phone is the source of truth (`src/data/sqliteRepository.ts`). Screens go through `src/data/repository.ts`. Signed-out use never calls the network.

Signed-in writes go to an outbox, then `src/sync/engine.ts` pulls and pushes. The cursor is per household (`syncCursor:${householdId}`). Offline edits are not overwritten. One bad outbox row does not block the rest. A paired auto-end (sleep then feed, or feed then sleep) is one SQLite transaction, and the outbox keeps that order after the baby row.

Sync target is the Seoul Supabase project `mzcywfgoueflqorpaoil`: `https://mzcywfgoueflqorpaoil.supabase.co`. Public URL, publishable key, and Google web client ID are in `src/sync/config.ts`.

## Screens and decisions

Home, Logs, Data, Care, and Settings are the tabs. The theme control stays at the top right of Settings. The tab bar adds the bottom safe-area inset so it sits above the Android system navigation bar.

Home has Feed, Change, and Sleep tabs. A tap only selects the tab. The last tab is `homeTab`; a new phone starts on Feed. Feed, Change, and Sleep use the same category colors in Day and Night: feed `#E6B85C`, change `#6BA37C`, sleep `#6B9AC4`. Weight, height, and the primary buttons use feed yellow `#E6B85C`, with dark text. Left, Right, and Bottle share the feed color. Labels on those fills are dark. Sleep shows Start. While that kind is running, its button row becomes one full-width Stop. The list is the five newest rows of the selected type. Below that is that tab's chart for the seven days before today, and the weight card.

Only one timer runs at a time, either a feed or a sleep. Logging a change does not touch it. Starting the other kind asks to stop the current timer first. A solid dark pill sits at the bottom center, just above the tab bar or the system navigation, on every screen while a timer runs. It does not take a row. Tapping it opens the timer. Stop is on the pill. On Home, the running kind's button row becomes one full-width Stop in that category color. The other kind's tab still shows its start controls. The latest ended feed or sleep can be marked Continue, a filled category button on the end row, and runs again from its original start. Feed, sleep, and change editors save as the fields change, drop the disclaimer, and put Delete on a full-width row at the bottom. Live timers share one one-second clock. It pauses when nothing is running and when the app is in the background. Elapsed time is the clock minus the saved start. On launch, an extra open feed or sleep of the same kind is closed so only the newest of that kind stays open.

Day charts (feed ml, changes, sleep hours) have no typical-range bands or reference lines. The info text describes the bars. Weight by Week and Height by Week keep the WHO percentile bands. Word ranges descriptively. Do not say "too much" or "not enough". The not-medical-advice line stays.

Data opens with a card titled with the baby's name: birth date, birth weight, age, latest weight, gain since birth when a weigh-in exists, and a height row (latest height, or a dash). Past 7 days (the seven complete local days before today, not today) also show average time between feeds, average time between changes, and average awake time between sleeps, or a dash when there is no pair. Feed and change averages skip a gap that crosses a day with no log of that kind, and they drop a gap longer than 12 hours. Awake time is the previous sleep's end to the next sleep's start, with the same empty-day skip. Add weight sits beside the weight. Add height sits at the right of the height row. The weight chart card matches Home, including Add weight. The height chart card has Add height inside it. Each chart opens its entries from a pencil button. A row opens the existing edit screen, which changes the value and date or deletes after confirm. Saves update SQLite and the outbox, then the charts and stats reload. The three day charts and the 24-hour clock follow.

Care has Soothing Sounds and Sensory Cards. Sounds are a gapless loop from one play/pause button, and they keep playing in the background. The lock screen can still pause or stop. The loops are 44.1 kHz stereo AAC-LC with no edit list, about −16 LUFS. Rain is a public-domain recording. Waves, stream, crickets, fan, and dryer play the heartbeat file until a recording is added in `src/soothe/sounds.ts`. Credits are in [AUDIO_CREDITS.md](AUDIO_CREDITS.md). Sensory Cards is twenty black-and-white cards in two columns. The viewer loops both ways. The slideshow starts when it opens, advances every 15 seconds, and a swipe starts that wait over. It runs only while that viewer is open and the app is in front, and the screen stays awake then. Stored vaccine rows are left as they are. Settings no longer offers a reminder, and a launch cancels any vaccine notification this phone had scheduled.

Themes are Day and Night only. The sun/moon control is only in the Settings header. Night is the default when nothing is saved. Day is Warm Cream: canvas `#F3ECE1`, surface `#FAF5EC`, primary `#E6B85C` with dark text `#1A140C`, text `#2B302C`, secondary text `#5F6962`, border `rgba(43,48,44,0.09)`, feed `#E6B85C`, change `#6BA37C`, sleep `#6B9AC4`, weight `#E6B85C`. Night is Midnight Amber: canvas `#13101D`, surface `#1D182B`, primary `#E6B85C` with dark text `#1A140C`, text `#E8DFD3`, secondary text `#A39BB2`, border `rgba(232,223,211,0.08)`, and the same feed, change, sleep, and weight colors. Every card uses the surface color. Night cards have no white overlay, only the surface and a 1px border. Cards are 16px radius. Action buttons are 12px radius. Type is Plus Jakarta Sans; Korean glyphs fall back to the system font. Icons are Lucide, except Change, bottle, and sleep, which use Tabler Icons `diaper`, `baby-bottle`, and `zzz` (MIT). The dirty mark uses `cloud`. A pencil in Settings and on the Data card opens Edit info. Saving a changed current weight updates today's weigh-in, or adds one dated today. Home Feed, Change, and Sleep are folder tabs: the active icon and label are cream, and inactive ones are gray. Home Feed is a row of solid Left, Right, and Bottle buttons. Care sounds are David's recordings except heartbeat and brown noise. Sensory Cards use a dim cream background and swipe only. A failed sync stays retrying, and a lost session shows a banner without clearing the outbox. Care's second section is Sensory Cards. The launcher, adaptive icon, and splash background are change green `#6BA37C`, with the bottle in cream `#FAF5EC`, centered in the safe zone.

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
