# Releasing

Releases are arm64 Android APKs for sideloading, built and signed by `.github/workflows/release.yml`.

1. Set the same version in `app.json` and `package.json`, and raise `android.versionCode`.
2. Apply any new files in `supabase/migrations`, in name order, before anyone installs the build.
3. Push a tag such as `v1.4.0-prototype`.

The workflow runs the tests, builds, checks the signing certificate, and publishes a prerelease with the APK. It fails if the tag does not match the version.

Always sign with `signing/debug.keystore`. Android refuses an update signed with another key, and uninstalling first deletes the log. It is the public React Native debug key: fine for sideloading, never for a store. See [signing/README.md](../signing/README.md).

`android/` and `ios/` are generated and not committed. To build locally with Java 17 and the Android SDK:

```bash
npx expo prebuild --platform android --no-install --clean
git checkout -- package.json
cd android && ./gradlew assembleRelease
```

## 1.4.0

Apply these before installing, and update both phones together:

- `20261227090000_sync_revisions.sql`
- `20261227100000_household_security.sql`
- `20261227110000_partner_notifications.sql`

If the app is installed first, it shows a sync error, keeps every edit, and catches up once they are applied. Notifications also need the setup in [worker/README.md](../worker/README.md).
