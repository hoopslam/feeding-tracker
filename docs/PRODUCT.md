# Baby Log

Personal log for David Cho and his wife in Seoul. Feeds, wet and dirty diapers, and weight, compared with published ranges. One baby per household in the UI. English default, Korean key-aligned in `src/i18n/index.ts`. Not a store product.

Latest APK: **v1.3.13-prototype** (`versionCode` 22), [feeding-tracker-1.3.13.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.13-prototype/feeding-tracker-1.3.13.apk). Branch from `main` and open pull requests into `main`. Rules: [AGENTS.md](../AGENTS.md).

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

Axis titles use `src/ui/chartAxis.tsx` so they sit clear of tick labels. Bars and bands are semi-transparent. Weight by Week: 3rd–97th is a light translucent pink from `primaryButton`, 15th–85th is a darker translucent pink, and the 3rd and 97th edges are dotted.

Home has folder tabs for Feed, Change, and Sleep. A tap only selects the tab. The last tab is saved as `homeTab` and restored; a new phone starts on Feed. Feed shows Left, Right, and Bottle directly. Those are the same one-tap starts as before, and Bottle still opens the editor with the timer running. Change has a Log button that opens Wet, Dirty, or Mixed and logs now. Sleep keeps Start. A running breastfeed or sleep timer sits in that tab's action area and the area grows to fit the elapsed time and Stop. Breastfeed also shows Switch side there. Tapping the time opens that session's screen. If the other timer is running on a different tab, a compact line shows its elapsed time and opens that tab. There is no separate timer card at the top of Home. The list is the five newest rows of the selected type only. See more opens that type's screen. It does not load more on Home. Below See more, Home shows only that tab's 7-day chart (today and the six days before). The weight card stays.

Activity rows are one shared component (`src/ui/ActivityRow.tsx`) on Home, Feed, Change, Sleep, and Logs. The category icon is at the far left. A bottle row uses the bottle icon. A breastfeed row uses a bold L or R in that same slot. There is no divider between rows on the same day. The start-to-start gap is the separator: a short vertical line and the gap, such as `2h 10m`, including across a loaded page boundary. The newest row's live "since last" line sits above that row's time in larger bold type and updates about once a minute. A horizontal rule appears only when the date changes, labeled Today, Yesterday, or a short date such as Mon, Nov 9. Rows under it show the time only. Logs uses the same date headers and has no gaps and no since-last line. Exact time, details, duration, and edit dots stay.

`src/ui/WeekCharts.tsx` is the 7-day chart. Home shows the active tab. Data shows all three, then the 24-hour clock. These charts have no typical-range bands or reference lines. The info button only says what the bars are. Feed bars are bottle ml. A dot still marks a day that includes a breastfeed, and nursing is not added as ml. Change bars stack wet and dirty, and a mixed change counts as one of each. Sleep bars are hours on that calendar day, with midnight crossings split and a running timer counted to now. Dotted horizontal gridlines label the vertical axis: bottle ml about every 200 ml, changes about every 2 or 5, sleep about every 4 hours, with the step adjusted so there are about 3–6 lines. The not-medical-advice line stays at the bottom of Home and Data.

Home and Data use one Weight by Week component, `src/ui/WeightChart.tsx`, with the Home drawing: light 3rd–97th band, darker 15th–85th band, and dotted 3rd and 97th lines in the same orange as the legend swatch. The legend does not list the 50th line or the logged-weight dots. The horizontal axis is labeled in weeks, with the title Weeks. The current weight is labeled with the baby's name, or "Baby weight:" when the name is blank. Gain per week, gained since birth, age reference ranges, and the older long-range bottle, diaper, and sleep summary charts stay off Data.

The clock defaults to today. Tapping the date opens a month calendar. Future days are not selectable. A dot marks a day that has a feed, a change, or sleep, including days a recorded feed or sleep interval overlaps. Days are marked from the logs already on the phone, not one query per day. A recorded feed or sleep with a real start and end is an arc on its ring, clipped to the selected day, including across midnight. A running feed or sleep extends to now. A point with no recorded length stays a dot. Diaper marks stay instants. Midnight is at the top, 06 on the right, noon at the bottom, 18 on the left.

Sleep still starts a timer that survives restart. Start time can be changed. Stop or a past entry sets the end. Back does not discard a running timer. Edit and delete use the shared rows.

Switch side ends the open breastfeed at now, as its own saved record, and starts a new record on the other side at that same time. It does not keep both sides on the original timer. The feed screen follows the new record. Pause and the rest of that screen stay there.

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

## Future work / monetization (not now)

Only if the app gains traction. Do not build these yet.

- A small ad banner near the bottom footer navigation.
- A paywall for partner sync and invite, and for data export.
