# Supabase schema

This folder is the next milestone. The app does not connect to Supabase: there is no project and no keys.

`migrations/20261025120000_init.sql` creates:

- `households`, `household_members`, `invites`
- `babies`, `feeds`, `weights`
- `is_member(household_id)` for row level security
- `create_household` and `accept_invite` so a household can be created and a second parent can join without a select-by-code policy
- soft deletes (`deleted_at` updates, no delete policy)
- `updated_at` set by the database on insert and update, for last-write-wins sync

When a project exists, apply the migration with the Supabase CLI against that project. The phone already stores the same row shapes in SQLite behind `src/data/repository.ts`.
