-- Feed tracker household sync.
-- Apply this file once on an empty database. It is safe to run again.
-- The phone keeps the same rows in SQLite and syncs them here.
-- Do not also apply an older init migration; this file is the whole schema.

create extension if not exists pgcrypto;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.prevent_household_change()
returns trigger
language plpgsql
as $$
begin
  if new.household_id is distinct from old.household_id then
    raise exception 'household_id is immutable';
  end if;
  if new.created_by is distinct from old.created_by then
    raise exception 'created_by is immutable';
  end if;
  return new;
end;
$$;

create table if not exists public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table if not exists public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver')),
  display_name text not null,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table if not exists public.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique check (char_length(code) = 6),
  created_by uuid not null references auth.users (id),
  expires_at timestamptz not null,
  accepted_by uuid references auth.users (id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.babies (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  name text not null,
  sex text not null check (sex in ('male', 'female')),
  birth_date date not null,
  birth_time time,
  birth_weight_g integer not null check (birth_weight_g > 0),
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.feeds (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  kind text not null check (kind in ('breast', 'bottle')),
  started_at timestamptz not null,
  ended_at timestamptz,
  segments jsonb not null default '[]'::jsonb,
  bottle_ml integer check (bottle_ml is null or bottle_ml > 0),
  bottle_contents text check (bottle_contents is null or bottle_contents in ('breast_milk', 'formula')),
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  constraint feeds_kind_fields check (
    (kind = 'breast' and bottle_ml is null and bottle_contents is null)
    or (kind = 'bottle' and bottle_ml is not null and bottle_contents is not null)
  )
);

create table if not exists public.weights (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  measured_on date not null,
  weight_g integer not null check (weight_g > 0),
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

alter table public.weights drop column if exists source;

create index if not exists feeds_baby_started_idx on public.feeds (baby_id, started_at);
create index if not exists feeds_household_updated_idx on public.feeds (household_id, updated_at);
create index if not exists weights_baby_day_idx on public.weights (baby_id, measured_on);
create index if not exists weights_household_updated_idx on public.weights (household_id, updated_at);
create index if not exists babies_household_updated_idx on public.babies (household_id, updated_at);

drop trigger if exists babies_set_updated_at on public.babies;
create trigger babies_set_updated_at
before insert or update on public.babies
for each row execute function public.set_updated_at();

drop trigger if exists feeds_set_updated_at on public.feeds;
create trigger feeds_set_updated_at
before insert or update on public.feeds
for each row execute function public.set_updated_at();

drop trigger if exists weights_set_updated_at on public.weights;
create trigger weights_set_updated_at
before insert or update on public.weights
for each row execute function public.set_updated_at();

drop trigger if exists babies_household_immutable on public.babies;
create trigger babies_household_immutable
before update on public.babies
for each row execute function public.prevent_household_change();

drop trigger if exists feeds_household_immutable on public.feeds;
create trigger feeds_household_immutable
before update on public.feeds
for each row execute function public.prevent_household_change();

drop trigger if exists weights_household_immutable on public.weights;
create trigger weights_household_immutable
before update on public.weights
for each row execute function public.prevent_household_change();

create or replace function public.is_member(hh uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.household_members as member
    where member.household_id = hh
      and member.user_id = auth.uid()
  );
$$;

revoke all on function public.is_member(uuid) from public;
grant execute on function public.is_member(uuid) to authenticated;

create or replace function public.create_household(household_name text, display_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into public.households (name, created_by)
  values (household_name, auth.uid())
  returning id into hh;
  insert into public.household_members (household_id, user_id, role, display_name)
  values (hh, auth.uid(), 'owner', display_name);
  return hh;
end;
$$;

revoke all on function public.create_household(text, text) from public;
grant execute on function public.create_household(text, text) to authenticated;

create or replace function public.create_invite()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  hh uuid;
  made text;
  exp timestamptz;
  attempt int := 0;
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  i int;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select member.household_id into hh
  from public.household_members as member
  where member.user_id = auth.uid()
  order by member.joined_at asc
  limit 1;
  if hh is null then
    raise exception 'no household';
  end if;
  exp := now() + interval '7 days';
  loop
    attempt := attempt + 1;
    if attempt > 8 then
      raise exception 'could not allocate invite code';
    end if;
    made := '';
    for i in 1..6 loop
      made := made || substr(alphabet, 1 + floor(random() * length(alphabet))::int, 1);
    end loop;
    begin
      insert into public.invites (household_id, code, created_by, expires_at)
      values (hh, made, auth.uid(), exp);
      return jsonb_build_object('code', made, 'expires_at', exp);
    exception
      when unique_violation then
        null;
    end;
  end loop;
end;
$$;

revoke all on function public.create_invite() from public;
grant execute on function public.create_invite() to authenticated;

create or replace function public.accept_invite(invite_code text, display_name text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  inv public.invites%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  select * into inv
  from public.invites
  where code = upper(invite_code)
  for update;
  if not found then
    raise exception 'invite not found';
  end if;
  if inv.accepted_at is not null then
    if inv.accepted_by = auth.uid() then
      return inv.household_id;
    end if;
    raise exception 'invite already used';
  end if;
  if inv.expires_at < now() then
    raise exception 'invite expired';
  end if;
  insert into public.household_members (household_id, user_id, role, display_name)
  values (inv.household_id, auth.uid(), 'caregiver', display_name)
  on conflict (household_id, user_id) do nothing;
  update public.invites
  set accepted_by = auth.uid(),
      accepted_at = now()
  where id = inv.id;
  return inv.household_id;
end;
$$;

revoke all on function public.accept_invite(text, text) from public;
grant execute on function public.accept_invite(text, text) to authenticated;

alter table public.households enable row level security;
alter table public.household_members enable row level security;
alter table public.invites enable row level security;
alter table public.babies enable row level security;
alter table public.feeds enable row level security;
alter table public.weights enable row level security;

grant select, update on public.households to authenticated;
grant select on public.household_members to authenticated;
grant select on public.invites to authenticated;
grant select, insert, update on public.babies to authenticated;
grant select, insert, update on public.feeds to authenticated;
grant select, insert, update on public.weights to authenticated;

drop policy if exists households_select on public.households;
create policy households_select on public.households
for select to authenticated
using (public.is_member(id));

drop policy if exists households_update on public.households;
create policy households_update on public.households
for update to authenticated
using (public.is_member(id))
with check (public.is_member(id));

drop policy if exists members_select on public.household_members;
create policy members_select on public.household_members
for select to authenticated
using (public.is_member(household_id));

drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites
for select to authenticated
using (public.is_member(household_id));

drop policy if exists invites_insert on public.invites;

drop policy if exists babies_select on public.babies;
create policy babies_select on public.babies
for select to authenticated
using (public.is_member(household_id));

drop policy if exists babies_insert on public.babies;
create policy babies_insert on public.babies
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists babies_update on public.babies;
create policy babies_update on public.babies
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

drop policy if exists feeds_select on public.feeds;
create policy feeds_select on public.feeds
for select to authenticated
using (public.is_member(household_id));

drop policy if exists feeds_insert on public.feeds;
create policy feeds_insert on public.feeds
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists feeds_update on public.feeds;
create policy feeds_update on public.feeds
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

drop policy if exists weights_select on public.weights;
create policy weights_select on public.weights
for select to authenticated
using (public.is_member(household_id));

drop policy if exists weights_insert on public.weights;
create policy weights_insert on public.weights
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists weights_update on public.weights;
create policy weights_update on public.weights
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

alter table public.babies replica identity full;
alter table public.feeds replica identity full;
alter table public.weights replica identity full;
alter table public.household_members replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'babies'
  ) then
    alter publication supabase_realtime add table public.babies;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'feeds'
  ) then
    alter publication supabase_realtime add table public.feeds;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'weights'
  ) then
    alter publication supabase_realtime add table public.weights;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'household_members'
  ) then
    alter publication supabase_realtime add table public.household_members;
  end if;
end $$;
