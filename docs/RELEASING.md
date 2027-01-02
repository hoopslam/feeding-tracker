# Releasing

Releases are arm64 Android APKs for sideloading, built and signed by `.github/workflows/release.yml`.

1. Set the same version in `app.json` and `package.json`, and raise `android.versionCode`.
2. Apply any new files in `supabase/migrations`, in name order, before anyone installs the build.
3. Run `npm test` and `npm run test:ui`. Nothing on GitHub runs them.
4. Push a tag such as `v1.8.0-prototype`.

The workflow checks types, builds, checks the signing certificate, and publishes a prerelease with the APK. It fails if the tag does not match the version.

Always sign with `signing/debug.keystore`. Android refuses an update signed with another key, and uninstalling first deletes the log. It is the public React Native debug key: fine for sideloading, never for a store. See [signing/README.md](../signing/README.md).

## Building locally

On Windows, this builds the working tree, committed or not, checks the signing certificate, and writes `dist/feeding-tracker-<version>-local.apk`:

```powershell
npm run build:apk
```

It takes about 5 minutes, or 7 from scratch. To start from scratch, for example after changing native dependencies, use `npm run build:apk -- -Clean`. It does not run the tests.

The script builds in a copy at `C:\dev\feeding-tracker`, because Android builds fail on long Windows paths. It expects:

- `C:\dev\jdk\<any name>`: a Java 17 JDK
- `C:\dev\android-sdk`: platforms 36 and 37.0, build-tools 37.0.0, NDK 27.1.12297006, CMake 3.30.5 and 3.22.1

On macOS or Linux, with Java 17 and the Android SDK:

```bash
npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
cd android && ./gradlew assembleRelease
```

`android/` and `ios/` are generated and not committed.

## 1.8.0

Apply `20270102090000_tummy_times.sql` before installing, and update both phones. If the notification worker runs, update it first. An app installed before the migration shows a sync error, keeps every edit, and catches up once it is applied.

Tummy time has its own tab on Home, in place of All, and is on the Data screen. It can be turned off in Settings. Past entries are added with the Add button beside each day, instead of in All.

## 1.7.0

No new migrations. Coming from before 1.4.0, apply the ones under 1.4.0 first.

A new look: a peach nursery by day and a moonlit sky by night. Home has an animated baby, or your own photos, that follows the running feed or sleep. Photos stay on the phone they were chosen on. Home now lists every entry and has an All tab, which also adds past entries, so the Logs screen is gone. The small timer shows on every tab.

## 1.6.0

No new migrations. 1.5.0 was never published, so this release includes it. Coming from before 1.4.0, apply the ones under 1.4.0 first.

New Home with folder tabs and the timer in them, forms with a Save button, a new Data screen, and a lavender Day theme. Undo, Continue, and the timer screen are gone.

## 1.5.0

No new migrations. Coming from before 1.4.0, apply the ones below first.

## 1.4.0

Apply these before installing, and update both phones together:

- `20261227090000_sync_revisions.sql`
- `20261227100000_household_security.sql`
- `20261227110000_partner_notifications.sql`

If the app is installed first, it shows a sync error, keeps every edit, and catches up once they are applied. Notifications also need the setup in [worker/README.md](../worker/README.md).
