-- Sleep sessions. Apply this on the Seoul project. Do not run it from the app.
-- Safe to run again. The phone keeps matching rows in SQLite and still syncs
-- feeds and diapers if this table is not applied yet.

create table if not exists public.sleeps (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  started_at timestamptz not null,
  ended_at timestamptz,
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint sleeps_duration check (ended_at is null or ended_at >= started_at)
);

create index if not exists sleeps_household_updated_idx on public.sleeps (household_id, updated_at);
create index if not exists sleeps_baby_started_idx on public.sleeps (baby_id, started_at);

drop trigger if exists sleeps_set_updated_at on public.sleeps;
create trigger sleeps_set_updated_at
before insert or update on public.sleeps
for each row execute function public.set_updated_at();

drop trigger if exists sleeps_household_immutable on public.sleeps;
create trigger sleeps_household_immutable
before update on public.sleeps
for each row execute function public.prevent_household_change();

alter table public.sleeps enable row level security;

grant select, insert, update on public.sleeps to authenticated;

drop policy if exists sleeps_select on public.sleeps;
create policy sleeps_select on public.sleeps
for select to authenticated
using (public.is_member(household_id));

drop policy if exists sleeps_insert on public.sleeps;
create policy sleeps_insert on public.sleeps
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists sleeps_update on public.sleeps;
create policy sleeps_update on public.sleeps
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

alter table public.sleeps replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'sleeps'
  ) then
    execute 'alter publication supabase_realtime add table public.sleeps';
  end if;
end $$;
