# Baby Log product handoff

This is the handoff for future agents and engineers. Read it before changing the app.

**Every feature or product-decision pull request updates this file in the same change.** A decision that is only in chat will be lost.

Shipped app version: **1.3.1** (Android `versionCode` 10). Prerelease: [feeding-tracker-1.3.1.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.1-prototype/feeding-tracker-1.3.1.apk). Working rules for agents are in [AGENTS.md](../AGENTS.md).

## What and why

Baby Log (formerly Feeding Tracker, and briefly Baby Feed Tracker in 1.1.1) is a portfolio and personal-use app for David Cho and his wife in Seoul. Their son was born around 2026-08-26. It is modeled on Amila's 육아일기. They log every feed so they can check amounts and frequency against what is typical for his age and weight. It is not a revenue bet.

## Users and principles

- Two parents, on their phones. Mobile-first. One baby per household in the current UI.
- English is the default UI language. Korean is available in Settings. A language already saved on the phone is kept. Korean in-app strings use 베이비 로그 for the app name.
- Reference numbers are a non-binding guide. Wording stays descriptive. The app does not say a number is too much or not enough. The not-medical-advice disclaimer stays on the screens that show those figures.
- Keep the scope tight. Personal sideload, not a store product, until the backlog says otherwise.

## Feature inventory

| Feature | Status | Version | Notes |
| --- | --- | --- | --- |
| Feed logging (left, right, bottle, timer, past entry, edit, delete) | Shipped | 1.0.0 | Timer stores the start time. An open breastfeed (`ended_at` null) syncs. |
| English default, Korean available | Shipped | 1.0.1 | `src/i18n/index.ts`. Korean is the source object; English must stay key-aligned. |
| WHO weight-for-age chart | Shipped | 1.0.0 | Days 0–730. Bands at the 3rd, 15th, 50th, 85th, and 97th. |
| Home layout: Left / Right / Bottle, compact chart | Replaced | 1.0.2 | Optional current weight on the baby form. Home itself was replaced in 1.3.0. |
| Home: Feed and Change tiles, pinned timer, paged logs, weight card | Shipped | 1.3.0 | Tabs are Home / History / Growth / Care. Volume, wet, poop, and gain charts stay on Growth. The age reference card moved there too. |
| Daily bottle-ml and monthly weight-gain bar charts | Shipped | 1.0.3 | Replaced the radar chart. Breastfeeding is minutes, never ml. |
| Native date and time pickers | Shipped | 1.0.2–1.0.4 | |
| Two-parent household sync and invites | Shipped | 1.1.0 | Optional. Signed-out and offline use still work. |
| Google sign-in | Shipped | 1.1.1 | Native account picker, web client ID only. |
| Email magic link | Shipped | 1.2.0 | Landed in source after the 1.1.1 APK. A 6-digit code still works if the email shows one. |
| Formula as the bottle default | Shipped | 1.1.1 | |
| Automatic sync | Shipped | 1.2.0 | Replaced the manual Sync button. |
| Pastel theme and Baby Log name and icon | Shipped | 1.2.0 | Package and scheme unchanged. 1.3.1 is a night page: charcoal background, lighter cards, light text, and the same five pastels for tiles, buttons, and charts. The icon is a bottle only. |
| Care tab (KDCA 0–24 month vaccines, to-dos, local reminders) | Shipped | 1.2.0 | Reminders default off: 09:00 local the day before. |
| Diapers (Wet, Dirty, Wet + Dirty, note, stool color, charts) | Shipped | 1.2.0 | Labels changed in 1.3.1. Stored kinds stay `pee`, `poop`, and `both`. |
| Radar chart | Dropped | 1.0.3 | Bar charts replaced it. |
| Kakao Login | Dropped | 1.1.0 | |
| Birth-time field | Dropped | 1.0.4 | Column `birth_time` remains in the database and is preserved on edit. |
| Clinic vs home weight | Dropped | 1.0.4 | One weight type. |
| JSON export | Dropped | 1.2.0 | Was on the share sheet, then behind Advanced in 1.1.1. |
| Manual Sync button | Dropped | 1.2.0 | |
| Milestones | Planned | — | Left out of the Care tab on purpose. |
| Remote push notifications | Planned | — | Local reminders shipped. Remote push did not. |
| iOS sideload / store | Planned | — | Android is the device David tests. |
| Custom SMTP so the email can show an OTP code | Planned | — | |
| Google OAuth consent verification for public use | Planned | — | The Cloud project is in Testing. |

## Decision log

Decisions below were made on 2026-10-25, while the prototype was built, unless the row gives another date.

| Decision | Reason |
| --- | --- |
| Kakao Login dropped | Account verification was more overhead than the app needs. The system share sheet already covers sending an invite through KakaoTalk. |
| Google + email auth | Google is the fast path. Email is the fallback when Google is unavailable. The default Supabase template only has `{{ .ConfirmationURL }}`, so email sign-in is a magic link to `feedinglog://auth-callback` (PKCE). The optional code box stays for a template that later shows a code. |
| Invite codes and a deep link | The second parent joins with a 6-digit code or `feedinglog://join?code=CODE`. The first signed-in phone uploads its existing log. A partner's pre-join local baby is not uploaded into the household. |
| Radar chart dropped for bar charts | The pentagon chart was hard to read. Daily bottle volume and monthly weight gain are bars. |
| No birth time | The field was unused in practice. The column stays so old rows and edits do not wipe it. |
| Single weight type | Clinic vs home did not change the chart. One weigh-in is enough. |
| Native date and time pickers | Steppers were slower than the system pickers. |
| Formula as the bottle default | That is the usual bottle for this family. Breast milk is still a choice. |
| Export removed | The household cloud is the backup. A JSON share sheet was extra surface. |
| Manual sync replaced | Each local write flushes the outbox when online. Realtime, returning to the app, reconnecting, and pull-to-refresh on Home pull the other phone. A status line replaces the button. |
| Push notifications deferred | A local reminder the day before a vaccine or to-do was enough. Remote push needs extra platform setup. |
| No poop normal band; wet-diaper band kept | Stool frequency varies too much (a breastfed baby past about 6 weeks may go several days without one). Wet diapers use the AAP/CDC figure of about 6 or more a day from day 5 of life, drawn as a light band and described as a published figure, not a verdict. Red, black, and white stool show a short “ask your pediatrician” hint (AAP). Yellow, green, and brown do not. |
| Milestones deferred | The Care tab is the KDCA schedule plus custom to-dos. Developmental milestones were left out. |
| Supabase moved from Sydney to Seoul | The family is in Seoul. The only project is `https://mzcywfgoueflqorpaoil.supabase.co`. Ignore any Sydney project. |
| No emulator testing | Nested virtualization on the build machine is unreliable. David installs the APK on his Android phone. |
| Stable debug signing key, GitHub prereleases | The same debug keystore signs every APK so an update keeps the on-phone SQLite file. Releases are prereleases, not Play Store uploads. |
| Pastel palette, 2026-10-28 | First pass was a light page. Superseded the same day by the night palette below. The five pastel hex values and the deep shades did not change. |

### 2026-10-28

| Decision | Reason |
| --- | --- |
| A pending local edit is not overwritten by a pull | Offline edits are stamped with the phone clock. The server trigger sets `updated_at` only when the edit is pushed. Last-write-wins on a newer remote timestamp would drop hours of offline work. The pull skips any row that still has an outbox op. The later push wins that row. Other rows still merge by server time. |
| Fast retries, then a one-minute watch | The ladder is 1s, 2s, 4s, 8s, 16s, 32s. It used to stop there. Foreground, reconnect, and the next local write still reset it. After that, a failed cycle retries every 60s so the queue cannot sit forever while the app is open. Offline at the start of a cycle still does not count as a failure. |
| One bad row does not block the outbox | The outbox is one op per row in SQLite, so it survives a restart and a later edit replaces the earlier one. Pushing the same id twice is an upsert. A unique violation updates the row that already landed. A constraint or permission error postpones that op. Network errors pause the cycle and retry the rest together. |
| Cursor overlaps equal timestamps | Pulls are ordered by `updated_at`, then id, in pages of 1000. The stored cursor is the max timestamp. The next pull uses `>=`, so rows that share that timestamp are read again. |
| Session refresh follows foreground, and a failed refresh is not a sign-out | Auto-refresh stops in the background and starts when the app is active or the network returns. If the access token is expired and the refresh fails because the network is down, the saved session stays and sync retries. Signed-out logging never needs a session. |
| Sync state stays available without the Home status line | `useSyncState()` returns the snapshot, including how many rows were postponed. `syncAttention(phase, deferred)` is offline, error, or nothing. `src/sync/status.ts` stays for copy. Home does not render that line. Settings still does. Pull-to-refresh on Home still syncs. |
| Home is Feed and Change, with the log underneath | The old dock stacked side buttons, Bottle, three diaper buttons, and Add past feed, and a running feed replaced that whole dock. Two tiles open those choices. A running breastfeed is a compact card pinned above the scroll, with no diaper buttons on it. Diapers save in one tap, then Undo or Edit. Recent feeds and diapers page in SQLite: first 10, then 20 at a time. The next side is the opposite of the side the last completed breastfeed ended on. |
| Night palette, 2026-10-28 | The page is warm charcoal #2A2622. Cards are #3A342C with a #9A8B7A line. Ink is #F7F1E8 and muted is #CDBBA8. The pastels stay the tiles, buttons, links, tabs, and chart marks: mint #E0F7F2 feed, sky #DCEFFF primary, cream #FFFBD7 bottle, pink #FFD6E8 change, lavender #E6E1F9 growth. Dark text on those fills is #241C18. The deep shades (#1F6B5C, #7A5A12, #9A3A63, #5B4A9E, #245F8C) are only for text and icons sitting on their own pastel. Chart bands use wash #4A433C so a pastel bar still shows. Danger text is #E8A099 on a dark wash #4A3834. Stool swatches stay realistic and live in the same token file. Status bar, splash, and the Android window use the charcoal background. Every text pair in the contrast test is at least 4.5:1. |
| Tab icons are SVG | The release tab bar was drawing the empty fallback glyph because the tabs had no `tabBarIcon`. The fix is a react-native-svg icon per tab, the same approach as the Home tiles. No icon font is added to the bundle. |
| App icon is a bottle only | The previous mark put a heart on the bottle. The launcher, adaptive foreground, monochrome, splash, and favicon are a bottle in the pastel colors on the charcoal background, with no heart. |
| Diaper labels are Wet and Dirty | Buttons, lists, the day strip, and both languages say Wet, Dirty, and Wet + Dirty (젖음, 응가, 젖음 + 응가). Keys stay `pee`, `poop`, and `both`, and the database kinds do not change. Each option has an icon. Stool-color copy still says stool, not Dirty. |
| Henry test household | A separate shared household named Henry test, for a baby named Henry, so a join code does not touch the real log. `scripts/seed-henry.mjs` signs in with the public publishable key, calls `create_household` and `create_invite`, and writes rows the same way the app does. It does not use a service-role key and it does not run SQL. Rows are tagged `henry-test-seed` in `note`. Rerunning the script soft-deletes that tag and writes the schedule again, then prints a new join code. Credentials stay in the environment or `scripts/.henry-test.local`, which is gitignored. |

## Data and licensing

- WHO Child Growth Standards tables in `src/data/who/` are © WHO, used under [CC BY-NC-SA 3.0 IGO](https://creativecommons.org/licenses/by-nc-sa/3.0/igo/). That requires attribution and non-commercial use. ShareAlike applies to that folder. Monetizing the app needs WHO's permission first. See `src/data/who/NOTICE.md`.
- Percentile and velocity math in `src/domain/lms.ts` and `src/domain/who.ts` is this project's own LMS implementation. It is not WHO Anthro code, and WHO does not endorse the app. The extended-tail adjustment beyond ±3 SD is not applied.
- CDC pages are US government works, public domain, and are the fallback when a feeding figure is taken from CDC rather than AAP or WHO.
- KDCA (국가예방접종 표준예방접종일정표 2025), AAP HealthyChildren, and CDC are cited on the in-app Sources screen (`src/domain/sources.ts`). Wet-diaper and stool-color copy points at those pages.
- The rest of the repository is MIT, Copyright 2026 David Cho.

## Architecture

Expo SDK 58, React Native, expo-router, TypeScript strict. Path alias `@/*` → `src/*`. Night theme tokens live in `src/ui/theme.ts` (`userInterfaceStyle: "dark"`). `app.json` splash and status bar, and `src/global.css`, use the same charcoal background.

### On the phone

SQLite file `feeding-tracker.db` is the screen source of truth, including when nobody is signed in. Screens talk to `src/data/repository.ts`. The implementation is `src/data/sqliteRepository.ts`.

Local tables: `settings`, `babies`, `feeds`, `weights`, `diapers`, `vaccine_records`, `todos`, `outbox`.

Client ids are UUIDs from `expo-crypto`, except vaccine rows. `vaccineRecordId(babyId, code)` is deterministic so both phones share one row per dose. Local writes enqueue the outbox unless the caller passes `{ enqueue: false }` (that path is for rows just pulled). A listener on a user enqueue starts a sync cycle. Rows the engine re-queues do not.

### Sync

`src/sync/engine.ts`:

- Pull, then push. One cycle runs at a time. Writes and realtime events that arrive together wait about 400ms and then run at most one follow-up cycle.
- The outbox lives in SQLite (`attempts`, `next_attempt_at`). It is still there after the app is killed, and `startSync` flushes it. One row per entity id. A newer local edit resets that row's backoff. Replaying a push upserts the same id. A unique violation (`23505`) updates the row that already landed.
- A pull does not apply a remote row, and does not clear the outbox, when that id is still pending. Last-write-wins on `updated_at` applies to rows with no pending op. Soft deletes (`deleted_at`) use the same rule.
- The database trigger sets `updated_at` to `now()` on write. After a successful push, the phone stores that server timestamp only if the local row is still the one that was sent. A local save does not overwrite `household_id` or `baby_id` on conflict. A remote apply does. `created_by` is coalesced and is never overwritten with null.
- Cursor is the max remote `updated_at`. Pages are ordered by `updated_at`, then id (1000 rows). The next pull uses `>=`, so equal timestamps are not skipped. The first signed-in phone uploads its log, including soft-deleted rows. A household that already has a baby is adopted instead.
- A constraint or permission error postpones that one op. Network and auth errors pause the cycle. Retry backoff is 1s, 2s, 4s, 8s, 16s, 32s, then every 60s until a cycle succeeds. Foreground, reconnect, and the next local write reset the ladder. Offline at the start of a cycle does not count as a failure.
- Realtime `postgres_changes` on `babies`, `feeds`, `weights`, `diapers`, `household_members`, `vaccine_records`, and `todos`, filtered by household. Also pull on foreground, NetInfo reconnect, and Home pull-to-refresh. Resubscribe after foreground or reconnect. There is no 30-second poll while sync is healthy.
- Auto-refresh stops in the background and starts on foreground and reconnect. A refresh that fails because the network is down keeps the saved session. Signed-out use does not call the network.
- `useSyncState()` returns the snapshot, including `deferred` when a row was postponed. `syncAttention(phase, deferred)` is `"offline"`, `"error"`, or null. Copy for a status line stays in `src/sync/status.ts`. A postponed row does not by itself mark the cycle as failed.

### Server

Seoul project only. SQL is in `supabase/migrations/`. David applies it. Agents do not run it against the live project.

| Migration | What it adds |
| --- | --- |
| `20261025180000_household_sync.sql` | Households, members, invites, babies, feeds, weights. RLS via `is_member`. RPCs below. |
| `20261025190000_harden_function_grants.sql` | Revokes `EXECUTE` on those functions from `anon` and `public`. Grants them to `authenticated`. |
| `20261025200000_care_and_realtime.sql` | `vaccine_records`, `todos`, `diapers`. Same membership policies. Adds those tables, plus babies, feeds, weights, and household members, to `supabase_realtime` when missing. |

All three are applied on Seoul. The first two landed while 1.1.x shipped. `20261025200000_care_and_realtime.sql` was applied on 2026-10-25. All three are written to be safe to run again.

Remote tables: `households`, `household_members`, `invites`, `babies`, `feeds`, `weights`, `diapers`, `vaccine_records`, `todos`.

Row level security uses `is_member(household_id)`. Inserts require `created_by = auth.uid()`. `household_id` and `created_by` are immutable after insert. `updated_at` is trigger-maintained. Diaper colors: pee stores no color; poop and both allow yellow, green, brown, black, red, white, or null.

`SECURITY DEFINER` RPCs, `search_path` pinned, executable by `authenticated` only:

- `is_member(uuid)`
- `create_household(text, text)`
- `create_invite()`
- `accept_invite(text, text)`

There is no service-role key in the repo.

### Auth and config

Public values, safe to ship, in `.env.example` and `src/sync/config.ts`:

- Supabase URL `https://mzcywfgoueflqorpaoil.supabase.co`
- Publishable key `sb_publishable_vm8sVDnfNksj2j9vKeMwNg_ju_2ivST`
- Google web client ID `289670250555-da7sl9j9v5q0glrfctbn9ronl7nf742j.apps.googleusercontent.com`

`EXPO_PUBLIC_*` overrides those at build time. The Android OAuth client is not in the repo. Google Sign-In is configured with the web client ID only. Do not add the Expo Google Sign-In config plugin (it demands a `google-services.json` or an iOS URL scheme).

Google Cloud project `baby-feed-tracker-512709` is in Testing mode. A Google account can sign in only after it is added as a test user. Public use needs consent-screen verification.

Session storage is chunked `expo-secure-store`. Auth uses PKCE (`detectSessionInUrl: false`). Email redirect is `feedinglog://auth-callback`. Query `code` exchanges for a session; a fragment with `access_token` and `refresh_token` calls `setSession`. Invite parsing requires exactly 6 alphanumerics so a PKCE code is not treated as an invite.

Android package `com.hoopslam.feedingtracker`. URL scheme `feedinglog`. Both stay. Google OAuth and the deep links depend on them.

## How to build and release

Node.js 22 or newer. `npm install`, then `npm test` and `npm run typecheck`.

Android sideload, from the repo root, with the JDK and Android SDK installed:

```bash
CI=1 npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
cd android && ./gradlew assembleRelease --no-daemon
```

Prebuild rewrites the `android` and `ios` scripts in `package.json`. Restore them before any commit. `android/` and `ios/` are gitignored.

`expo-build-properties` limits the APK to `arm64-v8a`. The bundle is embedded (`export:embed`). `plugins/withReleaseDebugSigning.js` copies `signing/debug.keystore` and signs release with it. Certificate SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`. Do not replace that keystore and do not run `keytool -importkeystore` on it. A new key forces an uninstall, and the uninstall deletes the log. Details are in `signing/README.md`.

The APK is `android/app/build/outputs/apk/release/app-release.apk`. Publish it as a GitHub prerelease (`vX.Y.Z-prototype`) named `feeding-tracker-X.Y.Z.apk`. Bump `expo.version` and `android.versionCode` in `app.json` together. David installs it on his arm64 phone. Do not use the emulator as the test gate.

Web (`npx expo start --web`) is useful for a quick look. `expo-sqlite` on web needs the cross-origin headers in `metro.config.js`.

## Known gaps and next up

- Milestones.
- Remote push notifications. Local day-before reminders already exist and default off.
- Custom SMTP, so the auth email can include an OTP code. Until then the magic link is the email path.
- Google consent-screen verification, and adding test users, before anyone outside the Testing list can use Google sign-in.
- iOS.
- Store listing, Sign in with Apple, and account deletion.
- Home-screen widgets and a Live Activity for the timer.
- Length, head circumference, and anything beyond weight-for-age.
