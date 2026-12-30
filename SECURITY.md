# Security

Report a vulnerability privately through **Security → Report a vulnerability** on this repository, not in a public issue. Only the latest version is supported.

## Public on purpose

- **The Supabase URL, publishable key, and Google web client ID.** They ship inside every copy of the app. Access is decided by row level security and database functions, which `tests/server` covers. Trying the app with an account on the live project is fine. Please do not security-test it, because it holds other people's data. Use your own project, or `npm test`.
- **`signing/debug.keystore` and its password.** This is the public React Native debug key, so a valid signature does not prove who built an APK. Install only APKs from this repository's releases.

A Supabase service-role key, an Expo access token, or a Firebase service account key is never public. If one is ever committed, revoke it first and then remove it.
