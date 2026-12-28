# Notification worker

Tells one caregiver's phone when another logs a feed, a diaper change, or a sleep.

It is a small Node process with no runtime dependencies. It polls the `notification_jobs` table in Supabase and sends through the Expo Push API. The app works without it.

## How a notification is made

1. A phone uploads a new feed, diaper, or sleep. A trigger adds one job per other household member who turned notifications on, in the same transaction, so a job exists exactly when the event does. Edits, past entries, and events more than 15 minutes old add none.
2. The worker claims a batch with `claim_notification_jobs`. Each job is leased, so several workers can run side by side.
3. It sends to each of the recipient's devices and marks the job sent, or returns it for a retry.

The message says what kind of event was logged. It does not name the baby or the caregiver, because it appears on lock screens and passes through Expo and Google.

## Delivery

Delivery is **at least once**. If the worker stops after Expo accepts a message and before the job is marked sent, the lease expires and the message goes out again. The Expo Push API has no idempotency key, so this cannot be closed completely. For "a feed was logged", a rare repeat is better than a missing message.

| What happens | Result |
| --- | --- |
| Network error, 429, or 5xx | The job is retried after 30 s, 1 min, 2 min, and so on, up to 15 min |
| Some devices failed | Only those devices are retried |
| Eight failed attempts, or older than one hour | The job is `dead` and stays in the table for seven days |
| `DeviceNotRegistered`, at once or in the receipt 15 minutes later | The token is deleted |
| The worker crashes | Its leases expire and the jobs are claimed again |
| `SIGTERM` | The current batch finishes, then the process exits |

Logs are one JSON object per line with counts, job ids, and error codes. They contain no tokens, names, user ids, or message text.

## Setup

The owner has to do these once. None of it is in the repo.

1. Apply `supabase/migrations/20261227110000_partner_notifications.sql` and the migrations before it.
2. Create an EAS project (`npx eas init`), which adds `extra.eas.projectId` to `app.json`.
3. Create a Firebase project with an Android app named `com.hoopslam.feedingtracker`. Put its `google-services.json` in the repo root and set `expo.android.googleServicesFile` to its path.
4. Create a Firebase service account key and upload it as the FCM V1 key with `npx eas credentials`. Do not commit that key.
5. Build and install a new app release. Until steps 2 and 3 are in a build, the app reports notifications as unconfigured.
6. Copy `.env.example` to `.env` and fill in the Supabase URL and service-role key.

## Run

Needs Node 24 or later. There is no build step.

```bash
node --env-file=.env src/main.ts
```

```bash
docker build -t baby-log-worker .
docker run --env-file .env baby-log-worker
```

```bash
npm ci && npm run typecheck && npm test
```

The tests use a fake sender and never call Expo. `tests/server/notifications.test.ts` in the main project runs this worker against the real SQL functions.

## Why there is no message broker

Postgres already holds the events, and the job has to commit with the event. With Redis or NATS the app would still need this table to publish from reliably, plus a second system to run and monitor. One household produces a few dozen events a day, and `FOR UPDATE SKIP LOCKED` handles far more than that.

A broker becomes worth it when several independent consumers need the same events, when polling and lease updates become a noticeable share of the database's load, or when delivery has to be faster than a poll interval at a scale where `LISTEN/NOTIFY` is not enough.
