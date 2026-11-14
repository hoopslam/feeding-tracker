-- Height log. Apply this on the Seoul project. Do not run it from the app.
-- Safe to run again. The phone keeps matching rows in SQLite and still syncs
-- the other tables if this table is not applied yet.
-- height_cm is centimeters.

create table if not exists public.heights (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  measured_at date not null,
  height_cm double precision not null check (height_cm > 0),
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists heights_household_updated_idx on public.heights (household_id, updated_at);
create index if not exists heights_baby_day_idx on public.heights (baby_id, measured_at);

drop trigger if exists heights_set_updated_at on public.heights;
create trigger heights_set_updated_at
before insert or update on public.heights
for each row execute function public.set_updated_at();

drop trigger if exists heights_household_immutable on public.heights;
create trigger heights_household_immutable
before update on public.heights
for each row execute function public.prevent_household_change();

alter table public.heights enable row level security;

grant select, insert, update on public.heights to authenticated;

drop policy if exists heights_select on public.heights;
create policy heights_select on public.heights
for select to authenticated
using (public.is_member(household_id));

drop policy if exists heights_insert on public.heights;
create policy heights_insert on public.heights
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists heights_update on public.heights;
create policy heights_update on public.heights
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

alter table public.heights replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'heights'
  ) then
    execute 'alter publication supabase_realtime add table public.heights';
  end if;
end $$;
