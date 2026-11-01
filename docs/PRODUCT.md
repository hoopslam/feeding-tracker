# Baby Log

Personal log for David Cho and his wife in Seoul. Goal: log feeds, wet and dirty diapers, and weight, and compare them with published ranges, in calm wording. One baby per household in the UI. English default, Korean in `src/i18n/index.ts` (key-aligned). Not a store product.

Shipped **1.3.3** (Android `versionCode` 12). [feeding-tracker-1.3.3.apk](https://github.com/hoopslam/feeding-tracker/releases/download/v1.3.3-prototype/feeding-tracker-1.3.3.apk). Rules: [AGENTS.md](../AGENTS.md).

Light palette only: cream `#FFFDF5`, white cards, pink `#F8C8C4` actions with `#333333` text, mint `#CDE5D8` and blue `#BAD4E0` charts, yellow `#FEF3B7` chips. Weight unit is kg or lbs. The sync cursor is stored per household, so joining an older household still pulls its baby. Settings can restore a previous household.

## Stack

Expo SDK 58, React Native, expo-router, TypeScript. `@/*` → `src/*`. Phone SQLite `feeding-tracker.db` is what screens read (`src/data/sqliteRepository.ts`). Tokens in `src/ui/theme.ts`. Icons are react-native-svg, including the tab bar. Launcher, adaptive icon, and splash are a chubby bottle of white milk on pink `#F8C8C4`. Package `com.hoopslam.feedingtracker`, scheme `feedinglog`.

## Shipped

Feeds (timer, sides, bottle, edit), diapers (stored `pee` / `poop` / `both`, labeled Wet / Dirty / Wet + Dirty), WHO weight-for-age, volume and gain charts, Care (KDCA vaccines, to-dos, local reminders off by default), Google sign-in and email magic link, automatic sync, Home / History / Growth / Care. Home is a header, pinned breastfeed timer, Feed and Change tiles, paged logs, and a weight card. Longer chart notes sit behind an info control. The disclaimer is one line.

## Decisions

- Seoul project only: `https://mzcywfgoueflqorpaoil.supabase.co`. No service-role key in the repo.
- Google is the fast sign-in. Email is a magic link to `feedinglog://auth-callback`. The Cloud project is in Testing.
- Formula is the usual bottle. Breastfeeding is minutes, never ml.
- Ranges stay descriptive. No “too much” or “not enough”.
- Offline edits are not overwritten by a pull. One bad outbox row does not block the rest. Retries end in a one-minute watch.
- The first signed-in phone uploads its log. A household that already has a baby is adopted instead.
- Joining another household does not reassign or upload the phone’s existing rows. The phone stays on a household the account already belongs to until Settings switches it.
- Invite codes last 7 days. `create_invite` uses the account’s earliest household.
- No emulator. Same debug keystore for every APK so the on-phone database survives an update.
- WHO tables in `src/data/who/` are CC BY-NC-SA 3.0 IGO. The rest of the repo is MIT, Copyright 2026 David Cho.

## Sync, households, invites

`src/sync/engine.ts` pulls, then pushes. SQLite is the screen source of truth. Signed-out use never calls the network.

`accept_invite` adds the signed-in user as a caregiver and leaves other memberships in place. Settings shows a 6-character code and Join, including when signed out (that state asks them to sign in first). After a join, the phone shows that household and drops outbox rows that belong to another household, so the real log is not uploaded and not deleted. Other households this account belongs to appear as “Use {name}”. That only changes the local active household and pulls it. No server migration is required.

Public config is in `src/sync/config.ts`: the URL above, publishable key `sb_publishable_vm8sVDnfNksj2j9vKeMwNg_ju_2ivST`, Google web client `289670250555-da7sl9j9v5q0glrfctbn9ronl7nf742j.apps.googleusercontent.com`.

## Migrations

All three are applied on Seoul. Agents add files under `supabase/migrations/` and do not run them.

| File | Adds |
| --- | --- |
| `20261025180000_household_sync.sql` | Households, members, invites, babies, feeds, weights, RLS, RPCs. Applied with 1.1.x. |
| `20261025190000_harden_function_grants.sql` | Execute granted to `authenticated` only. Applied with 1.1.x. |
| `20261025200000_care_and_realtime.sql` | Diapers, vaccines, to-dos, realtime. Applied 2026-10-25. |

RPCs, authenticated only: `is_member`, `create_household`, `create_invite`, `accept_invite`.

## Test household

`scripts/seed-henry.mjs` signs in with the publishable key and the app’s auth and RPCs. It does not use a service role and does not run SQL. Household name “Henry test”, baby Henry. Rows are tagged `henry-test-seed` in `note`. A rerun soft-deletes that tag and writes again, then prints a new join code. Codes expire in 7 days. Credentials stay in the environment or gitignored `scripts/.henry-test.local`.

## Release

```bash
CI=1 npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
cd android && ./gradlew assembleRelease --no-daemon
```

Restore `package.json` scripts if prebuild rewrites them. Do not commit `android/` or `ios/`. APK: `android/app/build/outputs/apk/release/app-release.apk`. Publish a GitHub prerelease `vX.Y.Z-prototype` named `feeding-tracker-X.Y.Z.apk`. Bump `expo.version` and `android.versionCode` together. arm64-v8a, embedded bundle, debug SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`.

## Open

Milestones, remote push, custom SMTP so email can show a code, Google consent verification, iOS, store listing, widgets, length and head circumference.
