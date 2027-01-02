# Architecture

## The phone

SQLite is the source of truth for every screen. A tap goes through a pure rule in `src/domain/session.ts`, which returns the rows to write. `LocalStore` saves them and their outbox entries in one transaction, and only then does the screen change. A failed save says so and keeps what was typed.

One timer runs at a time: a feed, a sleep, or tummy time. Starting one ends the other in the same transaction.

State is split into five providers (`src/state`): settings, log, actions, account, and photos. Sync publishes its status several times per cycle, and the split keeps that from re-rendering the log.

Baby photos are files in the app's own folder, and their names are settings of this phone, one for each baby and mood. They are not rows and have no outbox entry, so sync never sees them.

Statistics on the Data screen are pure functions over that log (`src/domain/stats.ts`), so every rule about what counts has a plain test. The daily charts for bottles, changes, and sleep are added up in SQL.

The schema is versioned with `PRAGMA user_version`. Migrations in `src/data/schema.ts` are append-only, and the upgrade from 1.3.38 is tested against a copy of its schema.

## Sync

One cycle settles the active household, pulls, closes duplicate timers, then uploads. Cycles never overlap. A failed cycle leaves the outbox as it was and retries with backoff.

| What can go wrong | What prevents it |
| --- | --- |
| A row commits between two table reads, or commits late with an earlier timestamp, and is skipped for good | Every write takes the next revision under its household's row lock, so revision order is commit order. A pull reads the household's revision first and fetches rows up to it. |
| An edit made offline overwrites a partner's newer edit | Uploads are conditional on the revision they were edited from. On a mismatch the phone merges three ways, using the copy it started from. |
| An edit made offline brings back a deleted entry | A delete wins the merge, except when this phone is undoing its own. |
| A tap lands while rows are downloading or uploading | A row with a queued edit is never overwritten. Each edit has a version, so an upload can tell it was superseded. |
| The server saves a row but the answer is lost | Ids are made on the phone. The retry finds the row and merges with it. |
| Both parents start a timer while offline | The session started last keeps running. The other ends when it began. Both phones reach the same result. |
| One bad row blocks the queue | It is postponed and the rest go through. |
| A partner's phone logs a new kind of entry before this phone is updated, and the cursor passes it | The schema step that adds the kind's table moves the cursor back to the start, so the next pull reads the household once more. |
| Another account signs in on the same phone | Rows and queued edits stay with the household they belong to. |

When the same field is changed on both phones, the later upload wins. This is simple and predictable, and with two people it is rare.

Realtime only says that something changed. The data always comes from a pull, so a missed event costs time and not data.

## The server

Every table has row level security through household membership. Membership and invites change only through SQL functions. Details are in [supabase/README.md](../supabase/README.md).

Joining a household always needs a tap: a link only fills in the code. Sign-in links carry a one-time PKCE code, and session tokens in a link are ignored.

## Notifications

A trigger adds a job in the same transaction as the event, so there is a job exactly when there is an event. A worker leases jobs with `FOR UPDATE SKIP LOCKED`, retries with backoff, and gives up after an hour. Delivery is at least once. [worker/README.md](../worker/README.md) covers this, and why there is no message broker.

## Limits

- The Postgres used in tests has one connection, so two transactions competing for a lock are not exercised.
- Every row of one baby's log is held in memory. At about 25 entries a day that is roughly 9,000 rows a year.
- App builds up to 1.3.38 write whole rows without a revision check, so they can still overwrite a partner's edit. Update both phones together.
