-- Household log for the next sync milestone.
-- Not applied anywhere in this prototype: there is no Supabase project yet.
-- The phone stores the same shapes in SQLite (see src/data/sqliteRepository.ts).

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

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role text not null check (role in ('owner', 'caregiver')),
  display_name text not null,
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create table public.invites (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code text not null unique check (char_length(code) = 6),
  created_by uuid not null references auth.users (id),
  expires_at timestamptz not null,
  accepted_by uuid references auth.users (id),
  accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.babies (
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

create table public.feeds (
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

create table public.weights (
  id uuid primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  baby_id uuid not null references public.babies (id) on delete cascade,
  measured_on date not null,
  weight_g integer not null check (weight_g > 0),
  source text not null check (source in ('home', 'clinic')),
  note text,
  created_by uuid not null references auth.users (id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index feeds_baby_started_idx on public.feeds (baby_id, started_at);
create index feeds_household_updated_idx on public.feeds (household_id, updated_at);
create index weights_baby_day_idx on public.weights (baby_id, measured_on);
create index weights_household_updated_idx on public.weights (household_id, updated_at);
create index babies_household_updated_idx on public.babies (household_id, updated_at);

create trigger babies_set_updated_at
before insert or update on public.babies
for each row execute function public.set_updated_at();

create trigger feeds_set_updated_at
before insert or update on public.feeds
for each row execute function public.set_updated_at();

create trigger weights_set_updated_at
before insert or update on public.weights
for each row execute function public.set_updated_at();

create trigger babies_household_immutable
before update on public.babies
for each row execute function public.prevent_household_change();

create trigger feeds_household_immutable
before update on public.feeds
for each row execute function public.prevent_household_change();

create trigger weights_household_immutable
before update on public.weights
for each row execute function public.prevent_household_change();

-- Security definer so policies can call it without recursing through RLS.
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
  where code = invite_code
  for update;
  if not found then
    raise exception 'invite not found';
  end if;
  if inv.accepted_at is not null then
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
grant select, insert on public.invites to authenticated;
grant select, insert, update on public.babies to authenticated;
grant select, insert, update on public.feeds to authenticated;
grant select, insert, update on public.weights to authenticated;

-- No delete grants. A delete is an update of deleted_at so it can sync.

create policy households_select on public.households
for select to authenticated
using (public.is_member(id));

create policy households_update on public.households
for update to authenticated
using (public.is_member(id))
with check (public.is_member(id));

create policy members_select on public.household_members
for select to authenticated
using (public.is_member(household_id));

-- Members can list their own invites. A code is accepted only through accept_invite.
create policy invites_select on public.invites
for select to authenticated
using (public.is_member(household_id));

create policy invites_insert on public.invites
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

create policy babies_select on public.babies
for select to authenticated
using (public.is_member(household_id));

create policy babies_insert on public.babies
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

create policy babies_update on public.babies
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

create policy feeds_select on public.feeds
for select to authenticated
using (public.is_member(household_id));

create policy feeds_insert on public.feeds
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

create policy feeds_update on public.feeds
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

create policy weights_select on public.weights
for select to authenticated
using (public.is_member(household_id));

create policy weights_insert on public.weights
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

create policy weights_update on public.weights
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

alter publication supabase_realtime add table public.feeds;
alter publication supabase_realtime add table public.weights;
