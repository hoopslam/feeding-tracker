# Baby Log

A phone app two parents use to log a baby's feeds, diapers, sleep, tummy time, and growth. It works offline, syncs between phones, and is built to be used one-handed at 3 a.m.

React Native (Expo SDK 58), TypeScript, SQLite on the phone, Postgres on Supabase, and a small Node worker for notifications. English and Korean.

<p>
  <img src="docs/images/demo-sync.webp" width="640" alt="Two phones side by side. Mom starts a feed, logs a change, and starts a sleep, and each shows on Dad's phone about a second later" />
</p>
<p>
  <img src="docs/images/demo-data.webp" width="316" alt="Data: today against a usual day, a week as daily bars, trends, and growth curves" />
  <img src="docs/images/demo-care.webp" width="316" alt="Care: soothing sounds started with one tap, and high-contrast cards swiped full screen" />
</p>

Recorded from the web build with made-up data.

## How it fits together

```mermaid
flowchart LR
  subgraph Phone
    UI[Screens] --> Rules[Session rules]
    Rules --> DB[(SQLite + outbox)]
    DB --> Sync[Sync engine]
  end
  Sync <-->|pull by revision, push if unchanged| PG[(Postgres, row level security)]
  PG -->|trigger adds a job| Jobs[(notification_jobs)]
  Jobs --> Worker[Node worker] --> Push[Expo Push] --> Partner[Partner's phone]
```

- **Offline first.** A tap saves the row and its outbox entry in one SQLite transaction. The network is never in the way.
- **No skipped updates.** Each write takes the next number from its household, so a phone knows exactly what it has and has not seen.
- **No silent overwrites.** An upload only applies to the version it was edited from. Otherwise the two edits are merged field by field, and a delete wins.
- **Tested as two phones.** The real sync engine runs on two simulated phones against real Postgres, with connections dropped at chosen points.

[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains the design and the failures it prevents. [docs/CASE_STUDY.md](docs/CASE_STUDY.md) tells how it got there.

## Run it

Needs Node.js 24 or newer.

```bash
npm install
npx expo start --web
```

The web build is the quickest look and keeps its data in the browser. For a phone, use `npx expo start` with an Expo Go that supports SDK 58, or a development build. Nothing needs an account until you turn on sharing.

To try sharing, sign in from two devices. This uses the author's Supabase project, so enter made-up data; there is no account deletion in the app yet. To use your own project instead, apply [the migrations](supabase/README.md) and put its values in `.env` (see `.env.example`).

## Checks

```bash
npm run typecheck
npm run lint
npm test          # rules, database, access policies, two-phone sync
npm run test:ui   # screens
```

`npm test` runs Postgres in WebAssembly, so it needs no Docker. Run all of these before opening a pull request, and `npm test` in `worker` after changing it. CI only checks types and lint, and that the worker builds.

## Where things are

| Path | What it holds |
| --- | --- |
| `src/domain` | Rules with no React or database: sessions, timeline, growth percentiles |
| `src/data` | SQLite schema, migrations, outbox, and the repository screens read from |
| `src/sync` | Sync engine and its Supabase, realtime, and push bindings |
| `src/state` | Providers for the log, actions, settings, account, and photos |
| `src/app`, `src/ui` | Screens (expo-router) and components |
| `supabase` | [Schema and access rules](supabase/README.md) |
| `worker` | [Partner notification worker](worker/README.md) |
| `tests` | Server rules and the two-phone simulator |

Releases are signed APKs built by GitHub Actions. See [docs/RELEASING.md](docs/RELEASING.md).

## Data and licences

Growth bands use the WHO Child Growth Standards, included under CC BY-NC-SA 3.0 IGO ([notice](src/data/who/NOTICE.md)). The percentile maths is this project's own. Icons are Lucide and Tabler. Fonts are Fredoka and Nunito, under the SIL Open Font License. Sounds are credited in [docs/AUDIO_CREDITS.md](docs/AUDIO_CREDITS.md). The code is MIT.

See [SECURITY.md](SECURITY.md) to report a vulnerability.

The app describes what was logged. It is not medical advice.
