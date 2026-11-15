# Baby Log

Personal log for David Cho and his wife in Seoul. Feeds, wet and dirty diapers, sleep, weight, and height. Weight and height charts use WHO percentile bands. Day charts do not draw typical-range bands. One baby per household in the UI. English default, Korean key-aligned in `src/i18n/index.ts`. Not a store product.

The handoff is [HANDOFF.md](HANDOFF.md). Latest APK: **v1.3.22-prototype** (`versionCode` 31), [feeding-tracker-1.3.22.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.22-prototype/feeding-tracker-1.3.22.apk). Branch from `main` and open pull requests into `main`. Rules: [AGENTS.md](../AGENTS.md).

## Architecture

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` → `src/*`. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`.

Phone SQLite `feeding-tracker.db` is what screens read (`src/data/sqliteRepository.ts`). Signed-out use never calls the network. Signed-in writes go to an outbox (`src/sync/engine.ts`): pull, then push. The sync cursor is per household (`syncCursor:${householdId}`), starting at the epoch for a household the phone has not pulled. Offline edits are not overwritten. One bad outbox row does not block the rest.

Seoul project only: `https://mzcywfgoueflqorpaoil.supabase.co`. Public config is in `src/sync/config.ts` (URL, publishable key, Google web client ID). No service-role key. Authenticated RPCs: `is_member`, `create_household`, `create_invite`, `accept_invite`. Invites last 7 days. `create_invite` uses the account’s earliest household. Joining adds the user as a caregiver and does not reassign or upload the phone’s existing rows. Other memberships switch with “Restore previous data”.

Migrations already on Seoul: `20261025180000_household_sync.sql`, `20261025190000_harden_function_grants.sql`, `20261025200000_care_and_realtime.sql`, `20261107084156_sleep_sessions.sql`, and `20261110233000_heights.sql`. Sleep and height were applied on 2026-11-11 with David's approval. Do not apply more SQL from the agent.

## Themes

`src/ui/theme.ts`. Exactly two persisted themes, Day and Night. The sun/moon button is only at the top right of the Settings header. There is no System option. The sun and the moon are `#FFD966`.

Saved `day`, `light`, and `system` stay Day. Saved `night`, `dark`, and `amber` stay Night. A phone with no saved theme starts on Night. Opening the app does not rewrite a theme the user already chose.

Day (Sunny Meadow): background `#D9EEFB`, primary cards cream `#FFF6DF`, secondary cards mint `#E3F4DA`, primary `#5FA8E8`, sun `#FFD966`, text `#263445`, subtext `#5A6A7A` (a step darker than `#5F6E7E` so it stays readable on the sky), feed `#FFA9B6`, change `#8FD9A8`, sleep `#B5A6F5`. Night (Midnight Cream): background `#141C38`, primary cards `#212B52`, secondary cards cream `#F6E9C8` with text `#2A2A3A` and subtext `#5C5648`, moon `#FFD966`, text `#FFF4DC`, subtext `#C9C3A8`, feed `#FFB86B`, change `#7EE0B5`, sleep `#9FB0FF`. Home cards stay the primary navy surface. Stats, Care, and the Data summary cards use the secondary surface. Weight buttons use `#FFD966`. Button labels on those fills are dark `#2A2A3A`. Text links on the day page use `#1A5F99` because `#5FA8E8` does not read on the sky. Cards are 20px radius. Day cards have a soft shadow. Night primary cards use a navy border. Screens keep the aliases (`bg`, `card`, `ink`, `feed`, `change`, `primary`). Chart bars, timer outlines, Stop buttons, tab borders, and the WHO bands read these tokens.

## Icons

Bottle: Tabler Icons `baby-bottle` (MIT, https://github.com/tabler/tabler-icons), copied into `src/ui/icons.tsx`. Diaper: original 24-grid, 2px round-stroke briefs with side tabs, same stroke weight as the bottle. Launcher, adaptive icon, and splash background are mint `#A8E0C4`. The bottle outline is midnight navy `#141C38`, centered inside the adaptive-icon safe zone (`scripts/render-bottle-icon.py`). Yellow does not contrast on the mint. WHO tables in `src/data/who/` are CC BY-NC-SA 3.0 IGO. The rest of the repo is MIT, Copyright 2026 David Cho.

## Charts and paging

Axis titles use `src/ui/chartAxis.tsx` so they sit clear of tick labels. Bars and bands are semi-transparent. Weight by Week: 3rd–97th is a light translucent pink from `primaryButton`, 15th–85th is a darker translucent pink, and the 3rd and 97th edges are dotted.

Home has folder tabs for Feed, Change, and Sleep. A tap only selects the tab. The last tab is saved as `homeTab` and restored; a new phone starts on Feed. Feed shows Left, Right, and Bottle directly. Left and Right start a breastfeed. Bottle starts an inline timer on Home, with Formula selected unless the parent switches it to breast milk. Stop asks for the ml, defaulting to the last saved volume, then stores the start, end, type, and volume. Tapping the running time still opens the full editor. Formula is also the default for a new bottle in that editor. Change has a Log button that opens Wet, Dirty, or Mixed and logs now. Sleep keeps Start. A running breastfeed, bottle, or sleep timer sits in that tab's action area and the area grows to fit it. The area uses the same background as the tabs, with a border in the activity color. The time is centered. Sleep's Stop button uses the sleep color. Breastfeed also shows Switch side there. Tapping the time opens that session's screen. If the other timer is running on a different tab, a compact line shows its elapsed time and opens that tab. There is no separate timer card at the top of Home. The list is the five newest rows of the selected type only. See more opens that type's screen. It does not load more on Home. Below See more, Home shows only that tab's 7-day chart (today and the six days before). The weight card stays.

Activity rows are one shared component (`src/ui/ActivityRow.tsx`) on Home, Feed, Change, Sleep, and Logs. The category icon is at the far left. A bottle row uses the bottle icon. A breastfeed row uses a bold L or R in that same slot. There is no divider between rows on the same day. The start-to-start gap is the separator: a short vertical line and the gap, such as `2h 10m`, including across a loaded page boundary. The newest row's live "since last" line sits above that row's time in larger bold type and updates about once a minute. A horizontal rule appears only when the date changes, labeled Today, Yesterday, or a short date such as Mon, Nov 9. Rows under it show the time only. Logs uses the same date headers and has no gaps and no since-last line. Exact time, details, duration, and edit dots stay.

`src/ui/WeekCharts.tsx` is the day chart on Home for the active tab, and all three on Data, before the 24-hour clock. The range is 7 days, 30 days, or a month. Month steps from the birth month through the current month and does not open a future month. The choice is not saved; it starts at 7 days. Totals come from SQLite `GROUP BY` on the local day: bottle ml, wet and dirty counts, and sleep hours. A sleep that crosses midnight is split across the days, and a running timer counts to now. There is no breastfeed marker on the feed chart. Dotted horizontal gridlines label the vertical axis, about every 200 ml, 2 or 5 changes, or 4 hours, adjusted to about 3–6 lines. On 30-day and month views the horizontal labels are about every 5 days. Tapping a bar shows that day's total. The info button only says what the bars are. The not-medical-advice line stays at the bottom of Home and Data. Month arrows have a 44dp tap target. Data opens with a card titled with the baby's name. Birth date, birth weight, age, latest weight, gain since birth when a weigh-in exists, and latest height when one is logged are inside that card. Last-7-day lines are time between feeds, feeds per day, bottle volume per day, time between sleeps, sleep per day, longest sleep, and changes per day. They also include average time between feeds, average time between changes, and average awake time between sleeps. Those three show a dash when there is no pair. Feed and change averages skip a gap that crosses a day with no log of that kind, and they drop a gap longer than 12 hours. Awake time is from one sleep's end to the next sleep's start, with the same empty-day skip. A per-day average divides only by days that have that kind of entry. Intervals use every pair in the week. A line is left out when there is nothing to count. There is no since-birth section. Those event totals come from SQLite aggregates. Weight is kilograms or pounds, matching the unit setting. Height is centimeters or inches. The wording stays factual.

Height is logged like weight: add, edit, and delete. Centimeters are stored. The kg setting shows centimeters and the lb setting shows inches. `Height by Week` sits under Weight by Week and uses the same chart: WHO length-for-age bands for the baby's sex, the same legend, a Weeks axis, and "{Name}'s height:" (`{이름}의 키:`). The info line cites WHO. Add weight sits inside the weight chart card, the same control as Home. Add height sits inside the height chart card. The named Data card has a small Add weight button beside the weight, and a height row with the latest height or a dash and Add height at the right. Chart day labels are the day of the month, centered under each bar. Care shows two cards. Each list scrolls inside the card, about 360dp tall. One is the KDCA schedule, age-group headers and dose rows, with no checkboxes. The other is CDC Learn the Signs. Act Early. (2022) milestones, the same list style, with a note that these are typical ages and not medical advice. Weight and height charts have an Entries link. That list opens the existing edit screen, which can change the value and date or delete with a confirm. Saves still update the local row and the outbox. No new migration.

Home and Data use one Weight by Week component, `src/ui/WeightChart.tsx`, with the Home drawing: light 3rd–97th band, darker 15th–85th band, and dotted 3rd and 97th lines in the same orange as the legend swatch. The legend does not list the 50th line or the logged-weight dots. The horizontal axis is labeled in weeks, with the title Weeks. The current weight is labeled "{Name}'s weight:", or "Baby's weight:" when the name is blank. Korean uses "{이름}의 몸무게:" and "아기 몸무게:". The old long-range bottle, diaper, and sleep summary charts, and the age reference-range card, are removed.

The clock defaults to today. Tapping the date opens a month calendar. Future days are not selectable. A dot marks a day that has a feed, a change, or sleep, including days a recorded feed or sleep interval overlaps. Days are marked from the logs already on the phone, not one query per day. A recorded feed or sleep with a real start and end is an arc on its ring, clipped to the selected day, including across midnight. A running feed or sleep extends to now. A point with no recorded length stays a dot. Diaper marks stay instants. Midnight is at the top, 06 on the right, noon at the bottom, 18 on the left.

Starting a feed or logging a change ends a running sleep at that moment, then saves the new row. Starting sleep ends a running breast or bottle timer first. A bottle keeps the ml shown on the timer. A diaper change does not end a feed. Those pairs are one SQLite transaction, and the outbox keeps that order after the baby row. Switch side is unchanged. On launch, an extra open breast, bottle, or sleep is closed so only the newest of each stays open. Live timers share one one-second clock, which pauses when nothing is running and when the app is in the background. Elapsed time is the clock minus the saved start.

Sleep still starts a timer that survives restart. Start time can be changed. Stop or a past entry sets the end. Back does not discard a running timer. Edit and delete use the shared rows.

Switch side ends the open breastfeed at now, as its own saved record, and starts a new record on the other side at that same time. It does not keep both sides on the original timer. The Home timer stays open while that swap happens. The feed screen follows the new record. Pause and the rest of that screen stay there.

The inline bottle timer shows the ml field from the start. It begins at the last saved bottle amount, or 90 ml. Stop saves that amount with the start, end, and type. Tapping the time still opens the editor.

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
- Head circumference. Height logging is already shipped.
- Google OAuth consent is still in Testing. Custom SMTP so the magic-link email can show a code.
- `src/ui/theme.test.ts` still expects the old light-palette contrast numbers. Day and Night were set to the approved colors. Do not recolor them to satisfy that test unless asked.

## Future work / monetization (not now)

Only if the app gains traction. Do not build these yet.

- A small ad banner near the bottom footer navigation.
- A paywall for partner sync and invite, and for data export.
