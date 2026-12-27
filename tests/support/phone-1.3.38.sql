-- The phone schema exactly as app version 1.3.38 created it. It never set user_version.
create table if not exists settings (
  key text primary key not null,
  value text not null
);

create table if not exists babies (
  id text primary key not null,
  household_id text not null,
  name text not null,
  sex text not null,
  birth_date text not null,
  birth_time text,
  birth_weight_g integer not null,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create table if not exists feeds (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  kind text not null,
  started_at text not null,
  ended_at text,
  segments_json text not null,
  bottle_ml integer,
  bottle_contents text,
  note text,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create index if not exists feeds_baby_started on feeds (baby_id, started_at);
create index if not exists feeds_household_updated on feeds (household_id, updated_at);

create table if not exists weights (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  measured_on text not null,
  weight_g integer not null,
  note text,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create table if not exists diapers (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  kind text not null,
  at text not null,
  poop_color text,
  note text,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create index if not exists diapers_baby_at on diapers (baby_id, at);
create index if not exists diapers_household_updated on diapers (household_id, updated_at);

create table if not exists sleeps (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  started_at text not null,
  ended_at text,
  note text,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create index if not exists sleeps_baby_started on sleeps (baby_id, started_at);
create index if not exists sleeps_household_updated on sleeps (household_id, updated_at);

create table if not exists vaccine_records (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  code text not null,
  done_on text not null,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create index if not exists vaccine_records_baby on vaccine_records (baby_id, code);
create index if not exists vaccine_records_household_updated on vaccine_records (household_id, updated_at);

create table if not exists todos (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  title text not null,
  due_on text,
  done_on text,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);

create index if not exists todos_baby on todos (baby_id, due_on);
create index if not exists todos_household_updated on todos (household_id, updated_at);

create table if not exists outbox (
  entity text not null,
  entity_id text not null,
  attempts integer not null default 0,
  next_attempt_at text,
  primary key (entity, entity_id)
);

create index if not exists weights_baby_day on weights (baby_id, measured_on);
create index if not exists weights_household_updated on weights (household_id, updated_at);

create table if not exists heights (
  id text primary key not null,
  household_id text not null,
  baby_id text not null,
  measured_on text not null,
  height_cm real not null,
  note text,
  created_by text,
  created_at text not null,
  updated_at text not null,
  deleted_at text
);
create index if not exists heights_baby_day on heights (baby_id, measured_on);
create index if not exists heights_household_updated on heights (household_id, updated_at);
