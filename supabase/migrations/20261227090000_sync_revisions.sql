-- Household revisions: a pull cursor that cannot skip a row.
-- Apply before shipping an app build that syncs by revision.
--
-- `updated_at` is unsafe as a cursor. now() is the transaction's start, so a slow
-- transaction can commit a row stamped earlier than one a phone has already read.
-- Here every write takes the next number from its household row and holds that
-- row's lock until commit. Within one household, revision order is commit order.
-- A phone reads households.sync_revision first and then the rows up to it; all of
-- those are committed, whichever table they are in.
--
-- App builds that page by `updated_at` keep working: the backfill does not touch it.
-- vaccine_records and todos are no longer synced by the app and are left alone.

begin;

alter table public.households add column if not exists sync_revision bigint not null default 0;

alter table public.babies add column if not exists revision bigint;
alter table public.feeds add column if not exists revision bigint;
alter table public.weights add column if not exists revision bigint;
alter table public.heights add column if not exists revision bigint;
alter table public.diapers add column if not exists revision bigint;
alter table public.sleeps add column if not exists revision bigint;

-- Without this the backfill would restamp updated_at and old builds would pull everything again.
alter table public.babies disable trigger user;
alter table public.feeds disable trigger user;
alter table public.weights disable trigger user;
alter table public.heights disable trigger user;
alter table public.diapers disable trigger user;
alter table public.sleeps disable trigger user;

create temporary table revision_backfill on commit drop as
select kind, id, household_id,
       row_number() over (partition by household_id order by updated_at, rank, id) as revision
from (
  select 'babies' as kind, 0 as rank, id, household_id, updated_at from public.babies
  union all select 'feeds', 1, id, household_id, updated_at from public.feeds
  union all select 'weights', 2, id, household_id, updated_at from public.weights
  union all select 'heights', 3, id, household_id, updated_at from public.heights
  union all select 'diapers', 4, id, household_id, updated_at from public.diapers
  union all select 'sleeps', 5, id, household_id, updated_at from public.sleeps
) as synced;

do $$
declare
  name text;
begin
  -- Running the file again must not renumber rows phones have already read.
  if exists (select 1 from public.households where sync_revision > 0) then
    return;
  end if;
  foreach name in array array['babies', 'feeds', 'weights', 'heights', 'diapers', 'sleeps']
  loop
    execute format(
      'update public.%I as target set revision = numbered.revision
       from revision_backfill as numbered
       where numbered.kind = %L and numbered.id = target.id',
      name, name
    );
  end loop;
  update public.households as household
  set sync_revision = newest.revision
  from (select household_id, max(revision) as revision from revision_backfill group by household_id) as newest
  where newest.household_id = household.id;
end $$;

alter table public.babies enable trigger user;
alter table public.feeds enable trigger user;
alter table public.weights enable trigger user;
alter table public.heights enable trigger user;
alter table public.diapers enable trigger user;
alter table public.sleeps enable trigger user;

alter table public.babies alter column revision set not null;
alter table public.feeds alter column revision set not null;
alter table public.weights alter column revision set not null;
alter table public.heights alter column revision set not null;
alter table public.diapers alter column revision set not null;
alter table public.sleeps alter column revision set not null;

create index if not exists babies_household_revision_idx on public.babies (household_id, revision);
create index if not exists feeds_household_revision_idx on public.feeds (household_id, revision);
create index if not exists weights_household_revision_idx on public.weights (household_id, revision);
create index if not exists heights_household_revision_idx on public.heights (household_id, revision);
create index if not exists diapers_household_revision_idx on public.diapers (household_id, revision);
create index if not exists sleeps_household_revision_idx on public.sleeps (household_id, revision);

-- SECURITY DEFINER because members may not write households.sync_revision themselves.
-- A revision sent by a client is always overwritten.
create or replace function public.assign_revision()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.households
  set sync_revision = sync_revision + 1
  where id = new.household_id
  returning sync_revision into new.revision;
  return new;
end;
$$;

revoke all on function public.assign_revision() from public, anon, authenticated;

create or replace trigger babies_assign_revision
before insert or update on public.babies
for each row execute function public.assign_revision();

create or replace trigger feeds_assign_revision
before insert or update on public.feeds
for each row execute function public.assign_revision();

create or replace trigger weights_assign_revision
before insert or update on public.weights
for each row execute function public.assign_revision();

create or replace trigger heights_assign_revision
before insert or update on public.heights
for each row execute function public.assign_revision();

create or replace trigger diapers_assign_revision
before insert or update on public.diapers
for each row execute function public.assign_revision();

create or replace trigger sleeps_assign_revision
before insert or update on public.sleeps
for each row execute function public.assign_revision();

commit;
