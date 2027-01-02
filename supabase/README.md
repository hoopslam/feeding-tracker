# Supabase schema

The phone keeps SQLite as the screen source of truth and syncs here while someone is signed in. The publishable key ships in the app. There is no service-role key in the repo.

## Migrations

Apply each file in `migrations/` once, in name order.

| File | What it adds |
| --- | --- |
| `20261025180000_household_sync` | Households, members, invites, babies, feeds, weights, and row level security |
| `20261025190000_harden_function_grants` | Household functions for signed-in users only |
| `20261025200000_care_and_realtime` | Diapers, vaccine records, to-dos, and the realtime publication |
| `20261107084156_sleep_sessions` | Sleeps |
| `20261110233000_heights` | Heights |
| `20261227090000_sync_revisions` | A revision per household, which the app pulls by |
| `20261227100000_household_security` | Stronger invites, leaving and removing members, tighter grants, same-household baby references |
| `20261227110000_partner_notifications` | Push tokens and the notification job queue |
| `20270102090000_tummy_times` | Tummy time, and its partner notification |

Apply `20261227090000` and `20261227100000` before installing an app build that needs them. Without them the new app shows a sync error, keeps every edit in its queue, and catches up once they are applied. Older app builds keep working after all three. The same goes for `20270102090000`. If the notification worker runs, update it before applying that one, because it holds the words for the new kind.

`20261227090000` takes a short exclusive lock on the synced tables while it numbers existing rows. `20261227100000` prints a warning if an existing row points at a baby in another household; the rest of the migration still applies.

`vaccine_records` and `todos` are no longer used by the app. Their rows are kept.

## How it works

- **Access.** Every table has row level security through `is_member`. Changes to membership and invites go only through functions. Rows are soft-deleted; clients cannot hard-delete.
- **Revisions.** Each write to a synced table takes the next number from its household row and holds that lock until it commits, so revision order is commit order within a household. `updated_at` cannot give that, because it is the time the transaction began.
- **Invites.** `create_invite(household)` makes an eight-character code that lasts seven days and works once. `create_invite()` without an argument makes six characters, for app builds up to 1.3.38. Ten wrong codes in 15 minutes lock an account out of `accept_invite` until the window passes. Its failures are returned as an HTTP 400 body instead of raised, because raising would roll back the recorded attempt.
- **Members.** The owner can remove others. When the owner leaves, the caregiver who joined first becomes owner. The last member cannot leave.
- **Notifications.** See [worker/README.md](../worker/README.md).

## Tests

`npm test` applies every migration to PGlite, which is Postgres in WebAssembly, and tests access, invites, revisions, and notifications in `tests/server`. `tests/sync` runs two simulated phones against it. PGlite has one connection, so the tests do not exercise two transactions competing for a lock.

## Dashboard

1. Authentication → Providers → Email: on. OTP length 6.
2. Authentication → URL configuration: Site URL `feedinglog://`, redirect allow list `feedinglog://**`. The app sends email links to `feedinglog://auth-callback`. A 6-digit code still works if a later template shows `{{ .Token }}`.
3. Authentication → Providers → Google: on, with the web client ID from `.env.production`.
4. Authentication → Rate limits: raise the email limit while testing codes.
5. Authentication → Sign In / Providers: "Allow new users to sign up" is on, so that people trying the app can test sharing. If that is abused, turn it off. Existing accounts keep working.
