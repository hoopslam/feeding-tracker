-- Partner notifications: a Postgres outbox that worker/ drains.
-- Safe to run again. Until a phone registers a token, no job is ever created.

begin;

create table if not exists public.push_tokens (
  token text primary key check (char_length(token) between 1 and 200),
  user_id uuid not null references auth.users (id) on delete cascade,
  platform text not null check (platform in ('android', 'ios')),
  locale text not null check (locale in ('en', 'ko')),
  updated_at timestamptz not null default now()
);
create index if not exists push_tokens_user_idx on public.push_tokens (user_id);

alter table public.push_tokens enable row level security;
revoke all on public.push_tokens from public, anon, authenticated;
grant select, delete on public.push_tokens to authenticated;
grant select, delete on public.push_tokens to service_role;

drop policy if exists push_tokens_select on public.push_tokens;
create policy push_tokens_select on public.push_tokens
for select to authenticated
using (user_id = auth.uid());

drop policy if exists push_tokens_delete on public.push_tokens;
create policy push_tokens_delete on public.push_tokens
for delete to authenticated
using (user_id = auth.uid());

-- A token names a device, not a person. When a second account turns notifications on for the
-- same phone the token moves to it, which RLS alone would refuse.
create or replace function public.register_push_token(device_token text, device_platform text, device_locale text)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  insert into public.push_tokens (token, user_id, platform, locale)
  values (device_token, auth.uid(), device_platform, device_locale)
  on conflict (token) do update
  set user_id = excluded.user_id, platform = excluded.platform, locale = excluded.locale, updated_at = now();
end;
$$;

revoke all on function public.register_push_token(text, text, text) from public, anon;
grant execute on function public.register_push_token(text, text, text) to authenticated;

create table if not exists public.notification_jobs (
  id bigint generated always as identity primary key,
  household_id uuid not null references public.households (id) on delete cascade,
  recipient_id uuid not null references auth.users (id) on delete cascade,
  event_kind text not null check (event_kind in ('feed', 'diaper', 'sleep')),
  event_id uuid not null,
  state text not null default 'pending' check (state in ('pending', 'leased', 'sent', 'dead')),
  attempts int not null default 0,
  next_attempt_at timestamptz not null default now(),
  lease_id uuid,
  lease_until timestamptz,
  -- Tokens that already got this message, so a retry after a partial failure skips them.
  delivered_tokens text[] not null default '{}',
  last_error text,
  created_at timestamptz not null default now(),
  unique (event_kind, event_id, recipient_id)
);
create index if not exists notification_jobs_open_idx
  on public.notification_jobs (next_attempt_at)
  where state in ('pending', 'leased');
create index if not exists notification_jobs_created_idx on public.notification_jobs (created_at);

alter table public.notification_jobs enable row level security;
revoke all on public.notification_jobs from public, anon, authenticated;

-- Runs in the transaction that logs the event, so a job exists if and only if the event does.
-- Insert only: an edit never notifies. The event itself must be recent, which excludes past
-- entries, a first upload, and rows that waited on an offline phone.
create or replace function public.queue_partner_notifications()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  happened_at timestamptz;
begin
  if tg_argv[0] = 'diaper' then
    happened_at := (to_jsonb(new) ->> 'at')::timestamptz;
  else
    happened_at := (to_jsonb(new) ->> 'started_at')::timestamptz;
  end if;
  if new.deleted_at is not null
    or happened_at not between now() - interval '15 minutes' and now() + interval '5 minutes' then
    return null;
  end if;
  insert into public.notification_jobs (household_id, recipient_id, event_kind, event_id)
  select new.household_id, member.user_id, tg_argv[0], new.id
  from public.household_members as member
  where member.household_id = new.household_id
    and member.user_id <> new.created_by
    and exists (select 1 from public.push_tokens as device where device.user_id = member.user_id)
  on conflict (event_kind, event_id, recipient_id) do nothing;
  return null;
end;
$$;

revoke all on function public.queue_partner_notifications() from public, anon, authenticated;

create or replace trigger feeds_notify_partner
after insert on public.feeds
for each row execute function public.queue_partner_notifications('feed');

create or replace trigger diapers_notify_partner
after insert on public.diapers
for each row execute function public.queue_partner_notifications('diaper');

create or replace trigger sleeps_notify_partner
after insert on public.sleeps
for each row execute function public.queue_partner_notifications('sleep');

-- Leases up to batch_size jobs. SKIP LOCKED lets several workers claim at once without
-- waiting for or repeating each other. A worker that dies leaves its lease to expire.
create or replace function public.claim_notification_jobs(batch_size int, lease_seconds int)
returns table (id bigint, lease_id uuid, event_kind text, attempts int, devices jsonb)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
#variable_conflict use_column
begin
  delete from public.notification_jobs as job where job.created_at < now() - interval '7 days';

  -- A notice about something hours old is worse than none.
  update public.notification_jobs as job
  set state = 'dead', lease_id = null, last_error = coalesce(job.last_error, 'expired')
  where (job.state = 'pending' or (job.state = 'leased' and job.lease_until < now()))
    and (job.created_at < now() - interval '1 hour' or job.attempts >= 8);

  return query
  with due as (
    select job.id
    from public.notification_jobs as job
    where (job.state = 'pending' and job.next_attempt_at <= now())
       or (job.state = 'leased' and job.lease_until < now())
    order by job.next_attempt_at, job.id
    limit batch_size
    for update skip locked
  ), claimed as (
    update public.notification_jobs as job
    set state = 'leased',
        attempts = job.attempts + 1,
        lease_id = gen_random_uuid(),
        lease_until = now() + make_interval(secs => lease_seconds)
    from due
    where job.id = due.id
    returning job.*
  )
  select claimed.id, claimed.lease_id, claimed.event_kind, claimed.attempts,
         -- Read at send time: a device that opted out, or a member who left, gets nothing.
         coalesce((
           select jsonb_agg(jsonb_build_object('token', device.token, 'locale', device.locale) order by device.token)
           from public.push_tokens as device
           join public.household_members as member
             on member.user_id = device.user_id and member.household_id = claimed.household_id
           where device.user_id = claimed.recipient_id
             and device.token <> all (claimed.delivered_tokens)
         ), '[]'::jsonb)
  from claimed
  order by claimed.id;
end;
$$;

-- Both return false when the lease was lost to another worker; that worker owns the outcome.
create or replace function public.complete_notification_job(job_id bigint, job_lease uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.notification_jobs
  set state = 'sent', lease_id = null, lease_until = null, last_error = null
  where id = job_id and state = 'leased' and lease_id = job_lease;
  return found;
end;
$$;

-- 30s, 1m, 2m, 4m, ... up to 15m between attempts, and dead after the eighth.
create or replace function public.fail_notification_job(job_id bigint, job_lease uuid, reason text, delivered text[])
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  update public.notification_jobs
  set state = case when attempts >= 8 then 'dead' else 'pending' end,
      next_attempt_at = now() + least(interval '30 seconds' * power(2, attempts - 1), interval '15 minutes'),
      delivered_tokens = delivered_tokens || delivered,
      last_error = left(reason, 200),
      lease_id = null,
      lease_until = null
  where id = job_id and state = 'leased' and lease_id = job_lease;
  return found;
end;
$$;

revoke all on function public.claim_notification_jobs(int, int) from public, anon, authenticated;
revoke all on function public.complete_notification_job(bigint, uuid) from public, anon, authenticated;
revoke all on function public.fail_notification_job(bigint, uuid, text, text[]) from public, anon, authenticated;
grant execute on function public.claim_notification_jobs(int, int) to service_role;
grant execute on function public.complete_notification_job(bigint, uuid) to service_role;
grant execute on function public.fail_notification_job(bigint, uuid, text, text[]) to service_role;

commit;
