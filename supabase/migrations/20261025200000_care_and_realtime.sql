-- Care records, diapers, and realtime publication.
-- Apply this on the Seoul project after the household migrations.
-- Safe to run again. The phone keeps matching rows in SQLite.

create table if not exists public.vaccine_records (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  code text not null,
  done_on date not null,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.todos (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  title text not null,
  due_on date,
  done_on date,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.diapers (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  kind text not null check (kind in ('pee', 'poop', 'both')),
  at timestamptz not null,
  poop_color text,
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint diapers_color check (
    (kind = 'pee' and poop_color is null)
    or (
      kind in ('poop', 'both')
      and (poop_color is null or poop_color in ('yellow', 'green', 'brown', 'black', 'red', 'white'))
    )
  )
);

create index if not exists diapers_household_updated_idx on public.diapers (household_id, updated_at);
create index if not exists diapers_baby_at_idx on public.diapers (baby_id, at);

create unique index if not exists vaccine_records_baby_code_active
  on public.vaccine_records (baby_id, code)
  where deleted_at is null;

create index if not exists vaccine_records_household_updated_idx
  on public.vaccine_records (household_id, updated_at);
create index if not exists todos_household_updated_idx
  on public.todos (household_id, updated_at);
create index if not exists todos_baby_due_idx
  on public.todos (baby_id, due_on);

drop trigger if exists diapers_set_updated_at on public.diapers;
create trigger diapers_set_updated_at
before insert or update on public.diapers
for each row execute function public.set_updated_at();

drop trigger if exists vaccine_records_set_updated_at on public.vaccine_records;
create trigger vaccine_records_set_updated_at
before insert or update on public.vaccine_records
for each row execute function public.set_updated_at();

drop trigger if exists todos_set_updated_at on public.todos;
create trigger todos_set_updated_at
before insert or update on public.todos
for each row execute function public.set_updated_at();

drop trigger if exists diapers_household_immutable on public.diapers;
create trigger diapers_household_immutable
before update on public.diapers
for each row execute function public.prevent_household_change();

drop trigger if exists vaccine_records_household_immutable on public.vaccine_records;
create trigger vaccine_records_household_immutable
before update on public.vaccine_records
for each row execute function public.prevent_household_change();

drop trigger if exists todos_household_immutable on public.todos;
create trigger todos_household_immutable
before update on public.todos
for each row execute function public.prevent_household_change();

alter table public.diapers enable row level security;
alter table public.vaccine_records enable row level security;
alter table public.todos enable row level security;

grant select, insert, update on public.diapers to authenticated;
grant select, insert, update on public.vaccine_records to authenticated;
grant select, insert, update on public.todos to authenticated;

drop policy if exists diapers_select on public.diapers;
create policy diapers_select on public.diapers
for select to authenticated
using (public.is_member(household_id));

drop policy if exists diapers_insert on public.diapers;
create policy diapers_insert on public.diapers
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists diapers_update on public.diapers;
create policy diapers_update on public.diapers
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

drop policy if exists vaccine_records_select on public.vaccine_records;
create policy vaccine_records_select on public.vaccine_records
for select to authenticated
using (public.is_member(household_id));

drop policy if exists vaccine_records_insert on public.vaccine_records;
create policy vaccine_records_insert on public.vaccine_records
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists vaccine_records_update on public.vaccine_records;
create policy vaccine_records_update on public.vaccine_records
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

drop policy if exists todos_select on public.todos;
create policy todos_select on public.todos
for select to authenticated
using (public.is_member(household_id));

drop policy if exists todos_insert on public.todos;
create policy todos_insert on public.todos
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists todos_update on public.todos;
create policy todos_update on public.todos
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

alter table public.diapers replica identity full;
alter table public.vaccine_records replica identity full;
alter table public.todos replica identity full;
alter table public.babies replica identity full;
alter table public.feeds replica identity full;
alter table public.weights replica identity full;
alter table public.household_members replica identity full;

do $$
declare
  name text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach name in array array[
    'babies',
    'feeds',
    'weights',
    'diapers',
    'household_members',
    'vaccine_records',
    'todos'
  ]
  loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = name
    ) then
      execute format('alter publication supabase_realtime add table public.%I', name);
    end if;
  end loop;
end $$;
