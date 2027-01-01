# Agent notes

Read [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) and [docs/PRODUCT.md](docs/PRODUCT.md) before changing code.

- Branch from `main` and open pull requests into `main`. Update the docs in the same pull request as the behaviour they describe.
- A bug fix comes with a test that failed before it. `npm run typecheck`, `npm run lint`, `npm test`, and `npm run test:ui` must pass. Run them locally: CI does not run the tests.
- SQLite is what screens read. Every write goes through `LocalStore`, so it commits together with its outbox entry.
- Session rules belong in `src/domain/session.ts`, not in components.
- Do not run SQL on the live Supabase project. Add a migration file and leave applying it to the owner. Never edit a migration that has been applied, and never edit a released step in `src/data/schema.ts`.
- Keep the package `com.hoopslam.feedingtracker`, the scheme `feedinglog`, and `signing/debug.keystore`. Changing any of them breaks updates or sign-in.
- The Supabase URL, publishable key, and Google web client ID are public. A service-role key must never be committed.
- No personal data in the repo, including names, dates, and invite codes. Use invented data in tests.
- Do not commit `android/` or `ios/`. [docs/RELEASING.md](docs/RELEASING.md) covers builds.
