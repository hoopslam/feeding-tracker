-- Invites, membership, and cross-household hardening.
-- Safe to run again.

begin;

create index if not exists household_members_user_idx on public.household_members (user_id);

alter function public.is_member(uuid) set search_path = public, pg_temp;
alter function public.create_household(text, text) set search_path = public, pg_temp;

-- Supabase grants every table privilege to these roles by default and relies on RLS.
-- Nothing in the app is readable signed out, and no client hard-deletes or truncates.
revoke all on
  public.households, public.household_members, public.invites, public.babies, public.feeds, public.weights,
  public.heights, public.diapers, public.sleeps, public.vaccine_records, public.todos
from anon;
revoke delete, truncate, references, trigger on
  public.households, public.household_members, public.invites, public.babies, public.feeds, public.weights,
  public.heights, public.diapers, public.sleeps, public.vaccine_records, public.todos
from authenticated;

-- A member may rename the household. created_by, created_at and sync_revision are the server's.
revoke insert, update on public.households from authenticated;
grant update (name) on public.households to authenticated;
revoke insert, update on public.household_members from authenticated;
revoke insert, update on public.invites from authenticated;

create or replace function public.is_owner(hh uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.household_members as member
    where member.household_id = hh
      and member.user_id = auth.uid()
      and member.role = 'owner'
  );
$$;

revoke all on function public.is_owner(uuid) from public, anon;
grant execute on function public.is_owner(uuid) to authenticated;

-- A code is a key to the household, so only its maker and the owner can read it back.
drop policy if exists invites_select on public.invites;
create policy invites_select on public.invites
for select to authenticated
using (public.is_member(household_id) and (created_by = auth.uid() or public.is_owner(household_id)));

-- Rows must point at a baby in their own household. New writes are checked at once.
-- Existing rows are validated below; if one fails, the constraint stays NOT VALID with a
-- warning instead of blocking the whole migration on old data.
create unique index if not exists babies_id_household_key on public.babies (id, household_id);

do $$
declare
  name text;
  rule text;
begin
  foreach name in array array['feeds', 'weights', 'heights', 'diapers', 'sleeps', 'vaccine_records', 'todos']
  loop
    rule := name || '_baby_household_fkey';
    if not exists (
      select 1 from pg_constraint where conname = rule and conrelid = format('public.%I', name)::regclass
    ) then
      execute format(
        'alter table public.%I add constraint %I foreign key (baby_id, household_id)
         references public.babies (id, household_id) on delete cascade not valid',
        name, rule
      );
    end if;
    begin
      execute format('alter table public.%I validate constraint %I', name, rule);
    exception
      when foreign_key_violation then
        raise warning '%: some rows point at a baby in another household; constraint left NOT VALID', name;
    end;
  end loop;
end $$;

-- Six-character codes stay valid until they expire. New app builds get eight.
alter table public.invites drop constraint if exists invites_code_check;
alter table public.invites drop constraint if exists invites_code_length;
alter table public.invites add constraint invites_code_length check (char_length(code) in (6, 8));

-- The alphabet has 32 characters, so five random bits pick one without bias.
-- gen_random_uuid() is core Postgres and uses the strong random source; the low five
-- bits of its last eight bytes are all random. pgcrypto is not needed, whichever
-- schema it is installed in.
create or replace function public.insert_invite(hh uuid, code_length int)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  expiry constant timestamptz := now() + interval '7 days';
  entropy bytea;
  made text;
begin
  for attempt in 1..8 loop
    entropy := uuid_send(gen_random_uuid());
    select string_agg(substr(alphabet, 1 + (get_byte(entropy, 7 + position) & 31), 1), '' order by position)
    into made
    from generate_series(1, code_length) as position;
    begin
      insert into public.invites (household_id, code, created_by, expires_at)
      values (hh, made, auth.uid(), expiry);
      return jsonb_build_object('code', made, 'expires_at', expiry);
    exception
      when unique_violation then null;
    end;
  end loop;
  raise exception 'could not allocate invite code';
end;
$$;

revoke all on function public.insert_invite(uuid, int) from public, anon, authenticated;

-- App builds up to 1.3.38 call this and can only type six characters, so it still makes six.
create or replace function public.create_invite()
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  hh uuid;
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
  return public.insert_invite(hh, 6);
end;
$$;

create or replace function public.create_invite(hh uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if not public.is_member(hh) then
    raise exception 'not a member';
  end if;
  return public.insert_invite(hh, 8);
end;
$$;

revoke all on function public.create_invite(uuid) from public, anon;
grant execute on function public.create_invite(uuid) to authenticated;

create or replace function public.revoke_invite(invite_code text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  delete from public.invites as invite
  where invite.code = upper(trim(invite_code))
    and invite.accepted_at is null
    and (invite.created_by = auth.uid() or public.is_owner(invite.household_id));
  if not found then
    raise exception 'invite not found';
  end if;
end;
$$;

revoke all on function public.revoke_invite(text) from public, anon;
grant execute on function public.revoke_invite(text) to authenticated;

create table if not exists public.invite_attempts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  failed_at timestamptz not null default now()
);
create index if not exists invite_attempts_user_idx on public.invite_attempts (user_id, failed_at);
alter table public.invite_attempts enable row level security;
revoke all on public.invite_attempts from public, anon, authenticated;

-- Raising would roll back the row that records the failed attempt. PostgREST lets a
-- function that returns normally choose the HTTP status, so a failure is returned as the
-- error body supabase-js already expects: old builds still see error.message.
create or replace function public.reject_invite(reason text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.invite_attempts (user_id) values (auth.uid());
  perform set_config('response.status', '400', true);
  return jsonb_build_object('code', 'P0001', 'message', reason, 'details', null, 'hint', null);
end;
$$;

revoke all on function public.reject_invite(text) from public, anon, authenticated;

-- The return type changes from uuid to jsonb. The household id is still a JSON string on the
-- wire, so callers cannot tell the difference.
drop function if exists public.accept_invite(text, text);
create function public.accept_invite(invite_code text, display_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  me constant uuid := auth.uid();
  inv public.invites%rowtype;
  failures int;
begin
  if me is null then
    raise exception 'not authenticated';
  end if;
  -- One attempt at a time per account, so parallel guesses cannot slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended(me::text, 0));
  delete from public.invite_attempts where user_id = me and failed_at < now() - interval '1 day';
  select count(*) into failures
  from public.invite_attempts
  where user_id = me and failed_at > now() - interval '15 minutes';
  if failures >= 10 then
    raise exception 'too many invite attempts, try again later';
  end if;

  select * into inv from public.invites where code = upper(trim(invite_code)) for update;
  if not found then
    return public.reject_invite('invite not found');
  end if;
  if inv.accepted_at is not null then
    -- A retry after a lost response succeeds. A removed member's old code does not.
    if inv.accepted_by = me and public.is_member(inv.household_id) then
      return to_jsonb(inv.household_id);
    end if;
    return public.reject_invite('invite already used');
  end if;
  if inv.expires_at < now() then
    return public.reject_invite('invite expired');
  end if;
  insert into public.household_members (household_id, user_id, role, display_name)
  values (inv.household_id, me, 'caregiver', accept_invite.display_name)
  on conflict (household_id, user_id) do nothing;
  update public.invites set accepted_by = me, accepted_at = now() where id = inv.id;
  return to_jsonb(inv.household_id);
end;
$$;

revoke all on function public.accept_invite(text, text) from public, anon;
grant execute on function public.accept_invite(text, text) to authenticated;

create or replace function public.remove_member(hh uuid, member_id uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  -- The household row serializes membership changes, so an owner always remains.
  perform 1 from public.households where id = hh for update;
  if not public.is_owner(hh) then
    raise exception 'only the owner can remove a member';
  end if;
  if member_id = auth.uid() then
    raise exception 'use leave_household to leave';
  end if;
  delete from public.household_members where household_id = hh and user_id = member_id;
  if not found then
    raise exception 'not a member';
  end if;
  -- The removed person may know an open code.
  delete from public.invites where household_id = hh and accepted_at is null;
end;
$$;

revoke all on function public.remove_member(uuid, uuid) from public, anon;
grant execute on function public.remove_member(uuid, uuid) to authenticated;

-- When the owner leaves, the caregiver who joined first becomes the owner. The last member
-- cannot leave, because nobody could ever open that log again.
create or replace function public.leave_household(hh uuid)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  heir uuid;
begin
  perform 1 from public.households where id = hh for update;
  if not public.is_member(hh) then
    raise exception 'not a member';
  end if;
  select user_id into heir
  from public.household_members
  where household_id = hh and user_id <> auth.uid()
  order by (role = 'owner') desc, joined_at, user_id
  limit 1;
  if heir is null then
    raise exception 'the last member cannot leave';
  end if;
  if public.is_owner(hh) then
    update public.household_members set role = 'owner' where household_id = hh and user_id = heir;
  end if;
  delete from public.household_members where household_id = hh and user_id = auth.uid();
  delete from public.invites where household_id = hh and created_by = auth.uid() and accepted_at is null;
end;
$$;

revoke all on function public.leave_household(uuid) from public, anon;
grant execute on function public.leave_household(uuid) to authenticated;

commit;
