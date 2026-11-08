# Baby Log

Personal log for David Cho and his wife in Seoul. Feeds, wet and dirty diapers, and weight, compared with published ranges. One baby per household in the UI. English default, Korean key-aligned in `src/i18n/index.ts`. Not a store product.

Latest APK: **v1.3.8-prototype** (`versionCode` 17), [feeding-tracker-1.3.8.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.8-prototype/feeding-tracker-1.3.8.apk). Branch from `main` and open pull requests into `main`. Rules: [AGENTS.md](../AGENTS.md).

## Architecture

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` → `src/*`. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`.

Phone SQLite `feeding-tracker.db` is what screens read (`src/data/sqliteRepository.ts`). Signed-out use never calls the network. Signed-in writes go to an outbox (`src/sync/engine.ts`): pull, then push. The sync cursor is per household (`syncCursor:${householdId}`), starting at the epoch for a household the phone has not pulled. Offline edits are not overwritten. One bad outbox row does not block the rest.

Seoul project only: `https://mzcywfgoueflqorpaoil.supabase.co`. Public config is in `src/sync/config.ts` (URL, publishable key, Google web client ID). No service-role key. Authenticated RPCs: `is_member`, `create_household`, `create_invite`, `accept_invite`. Invites last 7 days. `create_invite` uses the account’s earliest household. Joining adds the user as a caregiver and does not reassign or upload the phone’s existing rows. Other memberships switch with “Restore previous data”.

Migrations already on Seoul: `20261025180000_household_sync.sql`, `20261025190000_harden_function_grants.sql`, `20261025200000_care_and_realtime.sql`. Sleep is **not** applied yet: `supabase/migrations/20261107084156_sleep_sessions.sql`. David applies that file on Seoul. The phone still logs sleep in SQLite and still syncs feeds and diapers if the remote `sleeps` table is missing. Do not apply SQL from the agent.

## Themes

`src/ui/theme.ts`. Exactly two persisted themes, Day and Night. A sun/moon button on Home and in Settings switches them. There is no System option. Sleep uses accent `#8E9BF0` on both themes.

Saved `day`, `light`, and `system` stay Day. Saved `night`, `dark`, and `amber` stay Night. A phone with no saved theme starts on Night. Opening the app does not rewrite a theme the user already chose.

Day (Warm Amber Nursery): primary `#E89838`, secondary `#F3BE58`, background `#FAF6EF`, cards `#FFFFFF`, text `#2C2623`, muted `#7D7571`, success `#7CA982`. Night (Moonlight & Amber Dim): primary `#F4A24B`, secondary `#FFE082`, background `#121624`, cards `#1C2235`, text `#E2E8F0`, muted `#78829C`, alert `#E06C75`. Both use feed `#F4A24B`, diaper `#68D391`, growth `#F6AD55`. Button labels on those fills are dark `#2C2623`. Cards are 20px radius. Day cards have a soft shadow. Night cards use a dim gold border. Screens keep the aliases (`bg`, `card`, `ink`, `feed`, `change`, `primary`).

## Icons

Bottle: Tabler Icons `baby-bottle` (MIT, https://github.com/tabler/tabler-icons), copied into `src/ui/icons.tsx`. Diaper: original 24-grid, 2px round-stroke briefs with side tabs, same stroke weight as the bottle. Launcher and adaptive icon background are Night `#121624` behind the same white bottle outline (`scripts/render-bottle-icon.py`). Splash stays the day page color. WHO tables in `src/data/who/` are CC BY-NC-SA 3.0 IGO. The rest of the repo is MIT, Copyright 2026 David Cho.

## Charts and paging

Axis titles use `src/ui/chartAxis.tsx` so they sit clear of tick labels. Bars and bands are semi-transparent. Weight by Week: 3rd–97th is a light translucent pink from `primaryButton`, 15th–85th is a darker translucent pink, and the 3rd and 97th edges are dotted. Growth order: Weight by Week, Gain per week, one line “Gained since birth”, feed charts, diaper charts. Empty feed and diaper charts stay hidden. Daily bottle ml draws a dotted typical range from the latest known weight that day: 150–200 ml/kg/day, upper cap 1000 ml/day, legend “Typical range”, NHS/AAP note in the info control.

Home shows at most five newest activity rows, including sleep, and does not load more. "See more" opens History. History pages 30. Feed history and Change history page 30. Each feed or change row shows the gap from the previous same-type start (`2h 15m since previous feed`), including when that previous row is outside the page. Sleep is not part of those gaps. The previous start is one SQL lookup for the rows on the page, not one query per row. Home, Logs, Feed, Change, and Sleep share `src/ui/ActivityRow.tsx`: exact start time, a coarse "ago" label (one minute timer per screen, refreshed when the app returns), details, icon, edit dots, and the same-type gap on its own line. Rows are 96px. The footer labels are Logs and Data. Routes stay `/history` and `/growth`.

Growth has one 24-hour clock for a chosen local day (default today): midnight at the top, 06 on the right, noon at the bottom, 18 on the left. Feeds and changes are marks. Sleep is an arc clipped to that day. Wet, dirty, and mixed use different marks. Sleep charts are total hours per calendar day (overnight split at local midnight, no double count) and completed session length. No sleep targets.

Home Sleep starts a timer, or opens the running one. Start time can be changed. Stop or a past entry sets the end. Back does not discard a running timer. Edit and delete use the shared rows. An active sleep survives restart because it is a SQLite row with no end time.

The Bottle control matches the side buttons and uses the Tabler bottle icon. One tap stores a bottle session at the current time and opens its editor. Volume starts at the baby's latest saved bottle amount, or 90 ml. The editor is a numeric field with a start and an optional end. Stop records the end as now. Formula and breast-milk bottles both keep start and end. A stored end that equals the start is a legacy point-in-time row: the row omits duration instead of showing zero. Preset chips and the ±10 stepper are gone. Back leaves an open session in place.

The Sleep screen lists paged sleep history with the shared row, plus Start and Add a past sleep.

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
- `src/ui/theme.test.ts` still expects the old light-palette contrast numbers. Day and Night were set to the approved colors. Do not recolor them to satisfy that test unless asked.
