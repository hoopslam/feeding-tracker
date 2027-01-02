-- Tummy time. Apply before anyone installs an app build that logs it.
-- Safe to run again. Older app builds do not read this table and keep working.
--
-- Update the notification worker first, if it runs: it needs the words for the new kind.

begin;

create table if not exists public.tummy_times (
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
  revision bigint not null,
  constraint tummy_times_duration check (ended_at is null or ended_at >= started_at),
  constraint tummy_times_baby_household_fkey foreign key (baby_id, household_id)
    references public.babies (id, household_id) on delete cascade
);

create index if not exists tummy_times_household_revision_idx on public.tummy_times (household_id, revision);
create index if not exists tummy_times_baby_started_idx on public.tummy_times (baby_id, started_at);

create or replace trigger tummy_times_set_updated_at
before insert or update on public.tummy_times
for each row execute function public.set_updated_at();

create or replace trigger tummy_times_household_immutable
before update on public.tummy_times
for each row execute function public.prevent_household_change();

create or replace trigger tummy_times_assign_revision
before insert or update on public.tummy_times
for each row execute function public.assign_revision();

alter table public.tummy_times enable row level security;
revoke all on public.tummy_times from public, anon, authenticated;
grant select, insert, update on public.tummy_times to authenticated;

drop policy if exists tummy_times_select on public.tummy_times;
create policy tummy_times_select on public.tummy_times
for select to authenticated
using (public.is_member(household_id));

drop policy if exists tummy_times_insert on public.tummy_times;
create policy tummy_times_insert on public.tummy_times
for insert to authenticated
with check (public.is_member(household_id) and created_by = auth.uid());

drop policy if exists tummy_times_update on public.tummy_times;
create policy tummy_times_update on public.tummy_times
for update to authenticated
using (public.is_member(household_id))
with check (public.is_member(household_id));

alter table public.tummy_times replica identity full;

do $$
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tummy_times'
  ) then
    execute 'alter publication supabase_realtime add table public.tummy_times';
  end if;
end $$;

alter table public.notification_jobs drop constraint if exists notification_jobs_event_kind_check;
alter table public.notification_jobs add constraint notification_jobs_event_kind_check
  check (event_kind in ('feed', 'diaper', 'sleep', 'tummy'));

create or replace trigger tummy_times_notify_partner
after insert on public.tummy_times
for each row execute function public.queue_partner_notifications('tummy');

commit;
