# Supabase schema

Apply this file on the Seoul project `feed tracker` (`https://mzcywfgoueflqorpaoil.supabase.co`):

`migrations/20261025180000_household_sync.sql`

Then apply `migrations/20261025190000_harden_function_grants.sql`. It locks the household functions to signed-in users.

Then apply `migrations/20261025200000_care_and_realtime.sql`. It adds `vaccine_records`, `todos`, and `diapers`, with the same membership policies, and makes sure babies, feeds, weights, diapers, household members, vaccine records, and todos are in the `supabase_realtime` publication.

The first file is the whole schema. Both are safe to run again. Do not apply an older init migration; that file was removed so it is not run twice.

The SQL creates households, members, invites, babies, feeds, weights, diapers, vaccine records, and todos. Row level security uses `is_member`. Invites are created with `create_invite()` and accepted with `accept_invite(code)`, both `SECURITY DEFINER`. Rows are soft-deleted. `updated_at` is set by the database. Realtime is enabled for babies, feeds, weights, diapers, household members, vaccine records, and todos.

The phone keeps SQLite as the screen source of truth and syncs when someone is signed in. The publishable key ships in the app. There is no service-role key in the repo.

Dashboard steps after the SQL is applied:

1. Authentication → Providers → Email: on. OTP length 6.
2. Authentication → URL configuration: Site URL `feedinglog://`, redirect allow list `feedinglog://**`. The app sends email links to `feedinglog://auth-callback`. A 6-digit code still works if a later template shows `{{ .Token }}`.
3. Authentication → Providers → Google: on, with the web client ID from `.env.production`.
4. Authentication → Rate limits: raise the email limit while testing codes.
