import * as SQLite from "expo-sqlite";

import {
  DIAPER_DAY_COUNT_SQL,
  DIAPER_PAGE_SQL,
  FEEDS_BETWEEN_SQL,
  ACTIVITY_PAGE_SQL,
  FEED_PAGE_SQL,
  SLEEP_PAGE_SQL,
  assertPage,
} from "@/data/homeQueries";
import { createId } from "@/data/id";
import { stopFeed } from "@/domain/feeds";
import type { ActivityItem, ActivityStats, PageResult, Repository, SessionWrite } from "@/data/repository";
import type {
  Baby,
  BottleContents,
  Feed,
  FeedKind,
  Segment,
  Sex,
  Side,
  Diaper,
  DiaperKind,
  Sleep,
  PoopColor,
  HeightEntry,
  Todo,
  VaccineRecord,
  WeightEntry,
} from "@/domain/types";
import type { SyncEntity } from "@/sync/merge";

const SCHEMA = `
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
`;

type BabyRow = {
  id: string;
  household_id: string;
  name: string;
  sex: Sex;
  birth_date: string;
  birth_time: string | null;
  birth_weight_g: number;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type FeedRow = {
  id: string;
  household_id: string;
  baby_id: string;
  kind: FeedKind;
  started_at: string;
  ended_at: string | null;
  segments_json: string;
  bottle_ml: number | null;
  bottle_contents: BottleContents | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type HeightRow = {
  id: string;
  household_id: string;
  baby_id: string;
  measured_on: string;
  height_cm: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type WeightRow = {
  id: string;
  household_id: string;
  baby_id: string;
  measured_on: string;
  weight_g: number;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function parseSegments(json: string): Segment[] {
  let value: unknown;
  try {
    value = JSON.parse(json) as unknown;
  } catch {
    return [];
  }
  if (!Array.isArray(value)) return [];
  const segments: Segment[] = [];
  for (const item of value) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    const side = row.side;
    if (side !== "left" && side !== "right") continue;
    if (typeof row.startedAt !== "string") continue;
    const endedAt = typeof row.endedAt === "string" ? row.endedAt : null;
    segments.push({ side, startedAt: row.startedAt, endedAt });
  }
  return segments;
}

function toBaby(row: BabyRow): Baby {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    sex: row.sex,
    birthDate: row.birth_date,
    birthTime: row.birth_time,
    birthWeightG: row.birth_weight_g,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toFeed(row: FeedRow): Feed {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    kind: row.kind,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    segments: parseSegments(row.segments_json),
    bottleMl: row.bottle_ml,
    bottleContents: row.bottle_contents,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toHeight(row: HeightRow): HeightEntry {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    measuredOn: row.measured_on,
    heightCm: row.height_cm,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toWeight(row: WeightRow): WeightEntry {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    measuredOn: row.measured_on,
    weightG: row.weight_g,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

type VaccineRow = {
  id: string;
  household_id: string;
  baby_id: string;
  code: string;
  done_on: string;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type TodoRow = {
  id: string;
  household_id: string;
  baby_id: string;
  title: string;
  due_on: string | null;
  done_on: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toVaccine(row: VaccineRow): VaccineRecord {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    code: row.code,
    doneOn: row.done_on,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

type DiaperRow = {
  id: string;
  household_id: string;
  baby_id: string;
  kind: DiaperKind;
  at: string;
  poop_color: PoopColor | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type SleepRow = {
  id: string;
  household_id: string;
  baby_id: string;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toSleep(row: SleepRow): Sleep {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toDiaper(row: DiaperRow): Diaper {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    kind: row.kind,
    at: row.at,
    poopColor: row.kind === "pee" ? null : row.poop_color,
    note: row.note,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

function toTodo(row: TodoRow): Todo {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    title: row.title,
    dueOn: row.due_on,
    doneOn: row.done_on,
    createdBy: row.created_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const ENTITIES: readonly SyncEntity[] = ["baby", "feed", "weight", "diaper", "vaccine", "todo", "sleep"];

function isEntity(value: string): value is SyncEntity {
  return ENTITIES.some((entity) => entity === value);
}

class SqliteRepository implements Repository {
  constructor(private readonly db: SQLite.SQLiteDatabase) {}

  async getHouseholdId(): Promise<string> {
    const row = await this.db.getFirstAsync<{ value: string }>(
      "select value from settings where key = ?",
      "householdId",
    );
    if (row) return row.value;
    const id = createId();
    // Home reads the id and the baby together, so two creates can overlap.
    // Conflict keeps the first id. A plain insert then fails the whole open on web.
    await this.db.runAsync(
      "insert into settings (key, value) values (?, ?) on conflict(key) do nothing",
      "householdId",
      id,
    );
    const stored = await this.db.getFirstAsync<{ value: string }>(
      "select value from settings where key = ?",
      "householdId",
    );
    if (!stored) throw new Error("Could not store the household id.");
    return stored.value;
  }

  async getSetting(key: string): Promise<string | null> {
    const row = await this.db.getFirstAsync<{ value: string }>(
      "select value from settings where key = ?",
      key,
    );
    return row?.value ?? null;
  }

  async setSetting(key: string, value: string): Promise<void> {
    await this.db.runAsync(
      "insert into settings (key, value) values (?, ?) on conflict(key) do update set value = excluded.value",
      key,
      value,
    );
  }

  async getBaby(): Promise<Baby | null> {
    const householdId = await this.getHouseholdId();
    const row = await this.db.getFirstAsync<BabyRow>(
      "select * from babies where deleted_at is null and household_id = ? order by created_at asc limit 1",
      householdId,
    );
    return row ? toBaby(row) : null;
  }

  async getBabyById(id: string): Promise<Baby | null> {
    const row = await this.db.getFirstAsync<BabyRow>("select * from babies where id = ?", id);
    return row ? toBaby(row) : null;
  }

  async saveBaby(baby: Baby, options?: { enqueue?: boolean }): Promise<void> {
    const householdUpdate = options?.enqueue === false ? "household_id = excluded.household_id," : "";
    await this.db.runAsync(
      `insert into babies (
        id, household_id, name, sex, birth_date, birth_time, birth_weight_g, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${householdUpdate}
        name = excluded.name,
        sex = excluded.sex,
        birth_date = excluded.birth_date,
        birth_time = excluded.birth_time,
        birth_weight_g = excluded.birth_weight_g,
        created_by = coalesce(excluded.created_by, babies.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      baby.id,
      baby.householdId,
      baby.name,
      baby.sex,
      baby.birthDate,
      baby.birthTime,
      baby.birthWeightG,
      baby.createdBy ?? null,
      baby.createdAt,
      baby.updatedAt,
      baby.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("baby", baby.id);
  }

  async listFeeds(babyId: string): Promise<Feed[]> {
    const rows = await this.db.getAllAsync<FeedRow>(
      "select * from feeds where baby_id = ? and deleted_at is null order by started_at desc",
      babyId,
    );
    return rows.map(toFeed);
  }

  async listFeedsPage(babyId: string, limit: number, offset: number): Promise<PageResult<Feed>> {
    assertPage(limit, offset);
    const rows = await this.db.getAllAsync<FeedRow>(FEED_PAGE_SQL, babyId, limit + 1, offset);
    return { rows: rows.slice(0, limit).map(toFeed), hasMore: rows.length > limit };
  }

  async listFeedsStartedBetween(babyId: string, startIso: string, endIso: string): Promise<Feed[]> {
    const rows = await this.db.getAllAsync<FeedRow>(FEEDS_BETWEEN_SQL, babyId, startIso, endIso);
    return rows.map(toFeed);
  }

  async dailyBottleMl(babyId: string, startDate: string, endDate: string): Promise<{ date: string; ml: number }[]> {
    const day = localDaySql("started_at");
    const rows = await this.db.getAllAsync<{ day: string; ml: number }>(
      `select ${day} as day, sum(coalesce(bottle_ml, 0)) as ml
       from feeds
       where baby_id = ? and deleted_at is null and kind = 'bottle' and ended_at is not null
         and ${day} >= ? and ${day} <= ?
       group by day
       order by day`,
      babyId,
      startDate,
      endDate,
    );
    return rows.map((row) => ({ date: row.day, ml: Number(row.ml) || 0 }));
  }

  async dailyChangeCounts(
    babyId: string,
    startDate: string,
    endDate: string,
  ): Promise<{ date: string; wet: number; poop: number }[]> {
    const day = localDaySql("at");
    const rows = await this.db.getAllAsync<{ day: string; wet: number; poop: number }>(
      `select ${day} as day,
         sum(case when kind in ('pee', 'both') then 1 else 0 end) as wet,
         sum(case when kind in ('poop', 'both') then 1 else 0 end) as poop
       from diapers
       where baby_id = ? and deleted_at is null
         and ${day} >= ? and ${day} <= ?
       group by day
       order by day`,
      babyId,
      startDate,
      endDate,
    );
    return rows.map((row) => ({ date: row.day, wet: Number(row.wet) || 0, poop: Number(row.poop) || 0 }));
  }

  async dailySleepHours(
    babyId: string,
    startDate: string,
    endDate: string,
    nowIso: string,
  ): Promise<{ date: string; hours: number }[]> {
    const startLocal = `datetime(replace(substr(s.started_at, 1, 19), 'T', ' '), 'localtime')`;
    const endLocal = `datetime(replace(substr(coalesce(s.ended_at, ?), 1, 19), 'T', ' '), 'localtime')`;
    const rows = await this.db.getAllAsync<{ day: string; hours: number }>(
      `with recursive days(day) as (
         select ?
         union all
         select date(day, '+1 day') from days where day < ?
       )
       select days.day as day,
         coalesce(sum(
           max(0.0, (
             julianday(min(datetime(days.day, '+1 day'), ${endLocal}))
             - julianday(max(datetime(days.day), ${startLocal}))
           ) * 24.0)
         ), 0) as hours
       from days
       left join sleeps s
         on s.baby_id = ?
        and s.deleted_at is null
        and ${startLocal} < datetime(days.day, '+1 day')
        and ${endLocal} > datetime(days.day)
       group by days.day
       order by days.day`,
      startDate,
      endDate,
      nowIso,
      babyId,
      nowIso,
    );
    return rows.map((row) => ({ date: row.day, hours: Number(row.hours) || 0 }));
  }

  async activityStats(babyId: string, startDate: string, endDate: string, nowIso: string): Promise<ActivityStats> {
    const feedDay = localDaySql("started_at");
    const changeDay = localDaySql("at");
    const sleepStart = `datetime(replace(substr(started_at, 1, 19), 'T', ' '), 'localtime')`;
    const sleepEnd = `datetime(replace(substr(coalesce(ended_at, ?), 1, 19), 'T', ' '), 'localtime')`;
    const instant = `julianday(replace(substr(%COL%, 1, 19), 'T', ' '))`;
    const feedCountRow = await this.db.getFirstAsync<{ n: number }>(
      `select count(*) as n from feeds where baby_id = ? and deleted_at is null and ${feedDay} >= ? and ${feedDay} <= ?`,
      babyId,
      startDate,
      endDate,
    );
    const feedGapRow = await this.db.getFirstAsync<{ gap: number | null }>(
      `select avg((${instant.replace("%COL%", "started_at")} - ${instant.replace("%COL%", "prev")}) * 1440.0) as gap
       from (
         select started_at, lag(started_at) over (order by started_at) as prev
         from feeds
         where baby_id = ? and deleted_at is null and ${feedDay} >= ? and ${feedDay} <= ?
       )
       where prev is not null`,
      babyId,
      startDate,
      endDate,
    );
    const bottleRow = await this.db.getFirstAsync<{ ml: number }>(
      `select coalesce(sum(bottle_ml), 0) as ml from feeds
       where baby_id = ? and deleted_at is null and kind = 'bottle' and ended_at is not null
         and ${feedDay} >= ? and ${feedDay} <= ?`,
      babyId,
      startDate,
      endDate,
    );
    const sleepGapRow = await this.db.getFirstAsync<{ gap: number | null }>(
      `select avg((${instant.replace("%COL%", "started_at")} - ${instant.replace("%COL%", "prev")}) * 1440.0) as gap
       from (
         select started_at, lag(started_at) over (order by started_at) as prev
         from sleeps
         where baby_id = ? and deleted_at is null and ${localDaySql("started_at")} >= ? and ${localDaySql("started_at")} <= ?
       )
       where prev is not null`,
      babyId,
      startDate,
      endDate,
    );
    const sleepRows = await this.dailySleepHours(babyId, startDate, endDate, nowIso);
    const longestRow = await this.db.getFirstAsync<{ hours: number | null }>(
      `select max(
         (${instant.replace("%COL%", "coalesce(ended_at, ?)")} - ${instant.replace("%COL%", "started_at")}) * 24.0
       ) as hours
       from sleeps
       where baby_id = ? and deleted_at is null
         and ${sleepStart} < datetime(?, '+1 day')
         and ${sleepEnd} > datetime(?)`,
      nowIso,
      babyId,
      endDate,
      nowIso,
      startDate,
    );
    const changeRow = await this.db.getFirstAsync<{ n: number }>(
      `select count(*) as n from diapers where baby_id = ? and deleted_at is null and ${changeDay} >= ? and ${changeDay} <= ?`,
      babyId,
      startDate,
      endDate,
    );
    const sleepHours = sleepRows.reduce((sum, row) => sum + row.hours, 0);
    const feedDayRow = await this.db.getFirstAsync<{ n: number }>(
      `select count(distinct ${feedDay}) as n from feeds where baby_id = ? and deleted_at is null and ${feedDay} >= ? and ${feedDay} <= ?`,
      babyId,
      startDate,
      endDate,
    );
    const bottleDayRow = await this.db.getFirstAsync<{ n: number }>(
      `select count(distinct ${feedDay}) as n from feeds
       where baby_id = ? and deleted_at is null and kind = 'bottle' and ended_at is not null and coalesce(bottle_ml, 0) > 0
         and ${feedDay} >= ? and ${feedDay} <= ?`,
      babyId,
      startDate,
      endDate,
    );
    const changeDayRow = await this.db.getFirstAsync<{ n: number }>(
      `select count(distinct ${changeDay}) as n from diapers where baby_id = ? and deleted_at is null and ${changeDay} >= ? and ${changeDay} <= ?`,
      babyId,
      startDate,
      endDate,
    );
    const feedAvgRow = await this.db.getFirstAsync<{ gap: number | null }>(
      filteredGapSql("feeds", "started_at", feedDay),
      babyId,
      startDate,
      endDate,
    );
    const changeAvgRow = await this.db.getFirstAsync<{ gap: number | null }>(
      filteredGapSql("diapers", "at", changeDay),
      babyId,
      startDate,
      endDate,
    );
    const awakeRow = await this.db.getFirstAsync<{ gap: number | null }>(
      `select avg((julianday(curr_start) - julianday(prev_end)) * 1440.0) as gap
       from (
         select
           replace(substr(started_at, 1, 19), 'T', ' ') as curr_start,
           lag(case when ended_at is null then null else replace(substr(ended_at, 1, 19), 'T', ' ') end)
             over (order by started_at) as prev_end,
           ${localDaySql("started_at")} as curr_day,
           lag(case when ended_at is null then null else ${localDaySql("ended_at")} end)
             over (order by started_at) as prev_end_day
         from sleeps
         where baby_id = ? and deleted_at is null and ${localDaySql("started_at")} >= ? and ${localDaySql("started_at")} <= ?
       )
       where prev_end is not null
         and prev_end_day is not null
         and julianday(curr_start) > julianday(prev_end)
         and julianday(curr_day) - julianday(prev_end_day) between 0 and 1`,
      babyId,
      startDate,
      endDate,
    );
    return {
      feedCount: Number(feedCountRow?.n) || 0,
      feedDays: Number(feedDayRow?.n) || 0,
      feedGapMin: feedGapRow?.gap == null ? null : Number(feedGapRow.gap),
      avgFeedGapMin: feedAvgRow?.gap == null ? null : Number(feedAvgRow.gap),
      avgChangeGapMin: changeAvgRow?.gap == null ? null : Number(changeAvgRow.gap),
      avgAwakeMin: awakeRow?.gap == null ? null : Number(awakeRow.gap),
      bottleMl: Number(bottleRow?.ml) || 0,
      bottleDays: Number(bottleDayRow?.n) || 0,
      sleepGapMin: sleepGapRow?.gap == null ? null : Number(sleepGapRow.gap),
      sleepHours,
      sleepDays: sleepRows.filter((row) => row.hours > 0).length,
      longestSleepHours: longestRow?.hours == null ? null : Number(longestRow.hours),
      changeCount: Number(changeRow?.n) || 0,
      changeDays: Number(changeDayRow?.n) || 0,
    };
  }

  async getFeedById(id: string): Promise<Feed | null> {
    const row = await this.db.getFirstAsync<FeedRow>("select * from feeds where id = ?", id);
    return row ? toFeed(row) : null;
  }

  async saveFeed(feed: Feed, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    await this.db.runAsync(
      `insert into feeds (
        id, household_id, baby_id, kind, started_at, ended_at, segments_json,
        bottle_ml, bottle_contents, note, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        kind = excluded.kind,
        started_at = excluded.started_at,
        ended_at = excluded.ended_at,
        segments_json = excluded.segments_json,
        bottle_ml = excluded.bottle_ml,
        bottle_contents = excluded.bottle_contents,
        note = excluded.note,
        created_by = coalesce(excluded.created_by, feeds.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      feed.id,
      feed.householdId,
      feed.babyId,
      feed.kind,
      feed.startedAt,
      feed.endedAt,
      JSON.stringify(feed.segments),
      feed.bottleMl,
      feed.bottleContents,
      feed.note,
      feed.createdBy ?? null,
      feed.createdAt,
      feed.updatedAt,
      feed.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("feed", feed.id);
  }

  async keepNewestOpen(babyId: string, nowIso: string): Promise<void> {
    const feeds = await this.listFeeds(babyId);
    const sleeps = await this.listSleeps(babyId);
    const items: SessionWrite[] = [];
    const breast = feeds
      .filter((row) => row.kind === "breast" && row.deletedAt == null && row.endedAt == null)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
    const bottles = feeds
      .filter((row) => row.kind === "bottle" && row.deletedAt == null && row.endedAt == null)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
    const openSleeps = sleeps
      .filter((row) => row.deletedAt == null && row.endedAt == null)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
    for (const row of breast.slice(1)) items.push({ kind: "feed", row: endedFeed(row, nowIso) });
    for (const row of bottles.slice(1)) items.push({ kind: "feed", row: { ...row, endedAt: endAt(row.startedAt, nowIso), updatedAt: nowIso } });
    for (const row of openSleeps.slice(1)) {
      items.push({ kind: "sleep", row: { ...row, endedAt: endAt(row.startedAt, nowIso), updatedAt: nowIso } });
    }
    if (items.length > 0) await this.commitBatch(items);
  }

  async commitBatch(items: readonly SessionWrite[]): Promise<void> {
    if (items.length === 0) return;
    await this.db.withTransactionAsync(async () => {
      for (const item of items) {
        if (item.kind === "feed") await this.saveFeed(item.row, { enqueue: false });
        if (item.kind === "sleep") await this.saveSleep(item.row, { enqueue: false });
        if (item.kind === "diaper") await this.saveDiaper(item.row, { enqueue: false });
        const id = item.kind === "feed" ? item.row.id : item.kind === "sleep" ? item.row.id : item.row.id;
        await this.db.runAsync(
          `insert into outbox (entity, entity_id, attempts, next_attempt_at)
           values (?, ?, 0, null)
           on conflict (entity, entity_id) do update set attempts = 0, next_attempt_at = null`,
          item.kind,
          id,
        );
      }
    });
    onLocalWrite?.();
  }

  async softDeleteFeed(id: string, atIso: string): Promise<void> {
    await this.db.runAsync(
      "update feeds set deleted_at = ?, updated_at = ? where id = ?",
      atIso,
      atIso,
      id,
    );
    await this.enqueue("feed", id);
  }

  async listWeights(babyId: string): Promise<WeightEntry[]> {
    const rows = await this.db.getAllAsync<WeightRow>(
      "select * from weights where baby_id = ? and deleted_at is null order by measured_on asc",
      babyId,
    );
    return rows.map(toWeight);
  }

  async getWeightById(id: string): Promise<WeightEntry | null> {
    const row = await this.db.getFirstAsync<WeightRow>("select * from weights where id = ?", id);
    return row ? toWeight(row) : null;
  }

  async saveWeight(weight: WeightEntry, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    await this.db.runAsync(
      `insert into weights (
        id, household_id, baby_id, measured_on, weight_g, note, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        measured_on = excluded.measured_on,
        weight_g = excluded.weight_g,
        note = excluded.note,
        created_by = coalesce(excluded.created_by, weights.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      weight.id,
      weight.householdId,
      weight.babyId,
      weight.measuredOn,
      weight.weightG,
      weight.note,
      weight.createdBy ?? null,
      weight.createdAt,
      weight.updatedAt,
      weight.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("weight", weight.id);
  }

  async listHeights(babyId: string): Promise<HeightEntry[]> {
    const rows = await this.db.getAllAsync<HeightRow>(
      "select * from heights where baby_id = ? and deleted_at is null order by measured_on asc",
      babyId,
    );
    return rows.map(toHeight);
  }

  async getHeightById(id: string): Promise<HeightEntry | null> {
    const row = await this.db.getFirstAsync<HeightRow>("select * from heights where id = ?", id);
    return row ? toHeight(row) : null;
  }

  async saveHeight(height: HeightEntry, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    await this.db.runAsync(
      `insert into heights (
        id, household_id, baby_id, measured_on, height_cm, note, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        measured_on = excluded.measured_on,
        height_cm = excluded.height_cm,
        note = excluded.note,
        created_by = coalesce(excluded.created_by, heights.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      height.id,
      height.householdId,
      height.babyId,
      height.measuredOn,
      height.heightCm,
      height.note,
      height.createdBy ?? null,
      height.createdAt,
      height.updatedAt,
      height.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("height", height.id);
  }

  async softDeleteHeight(id: string, atIso: string): Promise<void> {
    await this.db.runAsync("update heights set deleted_at = ?, updated_at = ? where id = ?", atIso, atIso, id);
    await this.enqueue("height", id);
  }

  async listDiapers(babyId: string): Promise<Diaper[]> {
    const rows = await this.db.getAllAsync<DiaperRow>(
      "select * from diapers where baby_id = ? and deleted_at is null order by at desc",
      babyId,
    );
    return rows.map(toDiaper);
  }

  async listDiapersPage(babyId: string, limit: number, offset: number): Promise<PageResult<Diaper>> {
    assertPage(limit, offset);
    const rows = await this.db.getAllAsync<DiaperRow>(DIAPER_PAGE_SQL, babyId, limit + 1, offset);
    return { rows: rows.slice(0, limit).map(toDiaper), hasMore: rows.length > limit };
  }

  async listActivityPage(babyId: string, limit: number, offset: number): Promise<PageResult<ActivityItem>> {
    assertPage(limit, offset);
    const index = await this.db.getAllAsync<{ kind: string; id: string; at: string }>(
      ACTIVITY_PAGE_SQL,
      babyId,
      babyId,
      babyId,
      limit + 1,
      offset,
    );
    const page = index.slice(0, limit);
    const feedIds = page.filter((row) => row.kind === "feed").map((row) => row.id);
    const diaperIds = page.filter((row) => row.kind === "diaper").map((row) => row.id);
    const sleepIds = page.filter((row) => row.kind === "sleep").map((row) => row.id);
    const feeds = feedIds.length
      ? await this.db.getAllAsync<FeedRow>(
          `select * from feeds where id in (${feedIds.map(() => "?").join(",")})`,
          ...feedIds,
        )
      : [];
    const diapers = diaperIds.length
      ? await this.db.getAllAsync<DiaperRow>(
          `select * from diapers where id in (${diaperIds.map(() => "?").join(",")})`,
          ...diaperIds,
        )
      : [];
    const sleeps = sleepIds.length
      ? await this.db.getAllAsync<SleepRow>(
          `select * from sleeps where id in (${sleepIds.map(() => "?").join(",")})`,
          ...sleepIds,
        )
      : [];
    const feedById = new Map(feeds.map((row) => [row.id, toFeed(row)]));
    const diaperById = new Map(diapers.map((row) => [row.id, toDiaper(row)]));
    const sleepById = new Map(sleeps.map((row) => [row.id, toSleep(row)]));
    const rows: ActivityItem[] = [];
    for (const row of page) {
      if (row.kind === "feed") {
        const feed = feedById.get(row.id);
        if (feed) rows.push({ kind: "feed", at: row.at, feed });
      } else if (row.kind === "diaper") {
        const diaper = diaperById.get(row.id);
        if (diaper) rows.push({ kind: "diaper", at: row.at, diaper });
      } else {
        const sleep = sleepById.get(row.id);
        if (sleep) rows.push({ kind: "sleep", at: row.at, sleep });
      }
    }
    return { rows, hasMore: index.length > limit };
  }

  async countDiapersBetween(
    babyId: string,
    startIso: string,
    endIso: string,
  ): Promise<{ wet: number; poop: number }> {
    const row = await this.db.getFirstAsync<{ wet: number | null; poop: number | null }>(
      DIAPER_DAY_COUNT_SQL,
      babyId,
      startIso,
      endIso,
    );
    return { wet: Number(row?.wet) || 0, poop: Number(row?.poop) || 0 };
  }

  async getDiaperById(id: string): Promise<Diaper | null> {
    const row = await this.db.getFirstAsync<DiaperRow>("select * from diapers where id = ?", id);
    return row ? toDiaper(row) : null;
  }

  async saveDiaper(row: Diaper, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    const color = row.kind === "pee" ? null : row.poopColor;
    await this.db.runAsync(
      `insert into diapers (
        id, household_id, baby_id, kind, at, poop_color, note, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        kind = excluded.kind,
        at = excluded.at,
        poop_color = excluded.poop_color,
        note = excluded.note,
        created_by = coalesce(excluded.created_by, diapers.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      row.id,
      row.householdId,
      row.babyId,
      row.kind,
      row.at,
      color,
      row.note,
      row.createdBy ?? null,
      row.createdAt,
      row.updatedAt,
      row.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("diaper", row.id);
  }

  async listSleepsPage(babyId: string, limit: number, offset: number): Promise<PageResult<Sleep>> {
    assertPage(limit, offset);
    const rows = await this.db.getAllAsync<SleepRow>(SLEEP_PAGE_SQL, babyId, limit + 1, offset);
    return { rows: rows.slice(0, limit).map(toSleep), hasMore: rows.length > limit };
  }

  async listSleeps(babyId: string): Promise<Sleep[]> {
    const rows = await this.db.getAllAsync<SleepRow>(
      "select * from sleeps where baby_id = ? and deleted_at is null order by started_at desc",
      babyId,
    );
    return rows.map(toSleep);
  }

  async getSleepById(id: string): Promise<Sleep | null> {
    const row = await this.db.getFirstAsync<SleepRow>("select * from sleeps where id = ?", id);
    return row ? toSleep(row) : null;
  }

  async saveSleep(row: Sleep, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    await this.db.runAsync(
      `insert into sleeps (
        id, household_id, baby_id, started_at, ended_at, note, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        started_at = excluded.started_at,
        ended_at = excluded.ended_at,
        note = excluded.note,
        created_by = coalesce(excluded.created_by, sleeps.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      row.id,
      row.householdId,
      row.babyId,
      row.startedAt,
      row.endedAt,
      row.note,
      row.createdBy ?? null,
      row.createdAt,
      row.updatedAt,
      row.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("sleep", row.id);
  }

  async softDeleteSleep(id: string, atIso: string): Promise<void> {
    await this.db.runAsync("update sleeps set deleted_at = ?, updated_at = ? where id = ?", atIso, atIso, id);
    await this.enqueue("sleep", id);
  }

  async softDeleteDiaper(id: string, atIso: string): Promise<void> {
    await this.db.runAsync(
      "update diapers set deleted_at = ?, updated_at = ? where id = ?",
      atIso,
      atIso,
      id,
    );
    await this.enqueue("diaper", id);
  }

  async listVaccines(babyId: string): Promise<VaccineRecord[]> {
    const rows = await this.db.getAllAsync<VaccineRow>(
      "select * from vaccine_records where baby_id = ? and deleted_at is null order by done_on asc",
      babyId,
    );
    return rows.map(toVaccine);
  }

  async getVaccineById(id: string): Promise<VaccineRecord | null> {
    const row = await this.db.getFirstAsync<VaccineRow>("select * from vaccine_records where id = ?", id);
    return row ? toVaccine(row) : null;
  }

  async saveVaccine(row: VaccineRecord, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    await this.db.runAsync(
      `insert into vaccine_records (
        id, household_id, baby_id, code, done_on, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        code = excluded.code,
        done_on = excluded.done_on,
        created_by = coalesce(excluded.created_by, vaccine_records.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      row.id,
      row.householdId,
      row.babyId,
      row.code,
      row.doneOn,
      row.createdBy ?? null,
      row.createdAt,
      row.updatedAt,
      row.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("vaccine", row.id);
  }

  async softDeleteVaccine(id: string, atIso: string): Promise<void> {
    await this.db.runAsync(
      "update vaccine_records set deleted_at = ?, updated_at = ? where id = ?",
      atIso,
      atIso,
      id,
    );
    await this.enqueue("vaccine", id);
  }

  async listTodos(babyId: string): Promise<Todo[]> {
    const rows = await this.db.getAllAsync<TodoRow>(
      "select * from todos where baby_id = ? and deleted_at is null order by coalesce(due_on, '9999-99-99') asc, created_at asc",
      babyId,
    );
    return rows.map(toTodo);
  }

  async getTodoById(id: string): Promise<Todo | null> {
    const row = await this.db.getFirstAsync<TodoRow>("select * from todos where id = ?", id);
    return row ? toTodo(row) : null;
  }

  async saveTodo(row: Todo, options?: { enqueue?: boolean }): Promise<void> {
    const remoteIds = options?.enqueue === false ? "household_id = excluded.household_id, baby_id = excluded.baby_id," : "";
    await this.db.runAsync(
      `insert into todos (
        id, household_id, baby_id, title, due_on, done_on, created_by, created_at, updated_at, deleted_at
      ) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      on conflict(id) do update set
        ${remoteIds}
        title = excluded.title,
        due_on = excluded.due_on,
        done_on = excluded.done_on,
        created_by = coalesce(excluded.created_by, todos.created_by),
        updated_at = excluded.updated_at,
        deleted_at = excluded.deleted_at`,
      row.id,
      row.householdId,
      row.babyId,
      row.title,
      row.dueOn,
      row.doneOn,
      row.createdBy ?? null,
      row.createdAt,
      row.updatedAt,
      row.deletedAt,
    );
    if (options?.enqueue !== false) await this.enqueue("todo", row.id);
  }

  async softDeleteTodo(id: string, atIso: string): Promise<void> {
    await this.db.runAsync(
      "update todos set deleted_at = ?, updated_at = ? where id = ?",
      atIso,
      atIso,
      id,
    );
    await this.enqueue("todo", id);
  }

  async listAllRows(): Promise<{
    babies: Baby[];
    feeds: Feed[];
    weights: WeightEntry[];
    heights: HeightEntry[];
    vaccines: VaccineRecord[];
    todos: Todo[];
    diapers: Diaper[];
    sleeps: Sleep[];
  }> {
    const babies = await this.db.getAllAsync<BabyRow>("select * from babies order by created_at asc");
    const feeds = await this.db.getAllAsync<FeedRow>("select * from feeds order by started_at asc");
    const weights = await this.db.getAllAsync<WeightRow>("select * from weights order by measured_on asc");
    const heights = await this.db.getAllAsync<HeightRow>("select * from heights order by measured_on asc");
    const vaccines = await this.db.getAllAsync<VaccineRow>("select * from vaccine_records order by created_at asc");
    const todos = await this.db.getAllAsync<TodoRow>("select * from todos order by created_at asc");
    const diapers = await this.db.getAllAsync<DiaperRow>("select * from diapers order by at asc");
    const sleeps = await this.db.getAllAsync<SleepRow>("select * from sleeps order by started_at asc");
    return {
      babies: babies.map(toBaby),
      feeds: feeds.map(toFeed),
      weights: weights.map(toWeight),
      heights: heights.map(toHeight),
      vaccines: vaccines.map(toVaccine),
      todos: todos.map(toTodo),
      diapers: diapers.map(toDiaper),
      sleeps: sleeps.map(toSleep),
    };
  }

  async softDeleteWeight(id: string, atIso: string): Promise<void> {
    await this.db.runAsync(
      "update weights set deleted_at = ?, updated_at = ? where id = ?",
      atIso,
      atIso,
      id,
    );
    await this.enqueue("weight", id);
  }

  async listOutbox(): Promise<{ entity: SyncEntity; entityId: string; attempts: number; nextAttemptAt: string | null; seq: number }[]> {
    const rows = await this.db.getAllAsync<{
      entity: string;
      entity_id: string;
      attempts: number | null;
      next_attempt_at: string | null;
      seq: number;
    }>("select entity, entity_id, attempts, next_attempt_at, rowid as seq from outbox order by rowid");
    return rows.flatMap((row) =>
      isEntity(row.entity)
        ? [
            {
              entity: row.entity,
              entityId: row.entity_id,
              attempts: Number(row.attempts) || 0,
              nextAttemptAt: row.next_attempt_at,
              seq: Number(row.seq) || 0,
            },
          ]
        : [],
    );
  }

  async enqueueRow(entity: SyncEntity, entityId: string): Promise<void> {
    await this.enqueue(entity, entityId, false);
  }

  async scheduleOutboxRetry(
    entity: SyncEntity,
    entityId: string,
    attempts: number,
    nextAttemptAt: string,
  ): Promise<void> {
    await this.db.runAsync(
      "update outbox set attempts = ?, next_attempt_at = ? where entity = ? and entity_id = ?",
      attempts,
      nextAttemptAt,
      entity,
      entityId,
    );
  }

  async removeOutbox(entity: SyncEntity, entityId: string): Promise<void> {
    await this.db.runAsync("delete from outbox where entity = ? and entity_id = ?", entity, entityId);
  }

  async reassignHousehold(fromId: string, toId: string): Promise<void> {
    await this.db.withTransactionAsync(async () => {
      await this.db.runAsync("update babies set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update feeds set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update weights set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update heights set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update diapers set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update sleeps set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update vaccine_records set household_id = ? where household_id = ?", toId, fromId);
      await this.db.runAsync("update todos set household_id = ? where household_id = ?", toId, fromId);
    });
    await this.setSetting("householdId", toId);
  }

  /**
   * User edits reset backoff and wake sync.
   * The engine's enqueue leaves an existing op's attempts alone and does not wake sync,
   * so a pull cannot reset the failure ladder by re-queueing a row.
   */
  private async enqueue(entity: SyncEntity, entityId: string, notify = true): Promise<void> {
    if (notify) {
      await this.db.runAsync(
        `insert into outbox (entity, entity_id, attempts, next_attempt_at)
         values (?, ?, 0, null)
         on conflict (entity, entity_id) do update set attempts = 0, next_attempt_at = null`,
        entity,
        entityId,
      );
      onLocalWrite?.();
      return;
    }
    await this.db.runAsync(
      `insert into outbox (entity, entity_id, attempts, next_attempt_at)
       values (?, ?, 0, null)
       on conflict (entity, entity_id) do nothing`,
      entity,
      entityId,
    );
  }
}

let onLocalWrite: (() => void) | null = null;

/** The sync engine flushes the outbox as soon as a local row is queued. */
export function setLocalWriteListener(listener: (() => void) | null): void {
  onLocalWrite = listener;
}

let opening: Promise<Repository> | null = null;

/** Local calendar day for an ISO instant stored with a `T` and a `Z`. */
function endAt(startedAt: string, nowIso: string): string {
  return Date.parse(nowIso) >= Date.parse(startedAt) ? nowIso : startedAt;
}

function endedFeed(row: Feed, nowIso: string): Feed {
  const ended = stopFeed(row, endAt(row.startedAt, nowIso));
  return ended.endedAt ? ended : { ...row, endedAt: endAt(row.startedAt, nowIso), updatedAt: nowIso };
}

function localDaySql(column: string): string {
  return `date(replace(substr(${column}, 1, 19), 'T', ' '), 'localtime')`;
}

/** Start-to-next-start minutes. Drops a gap that skips a calendar day or runs past 12 hours. */
function filteredGapSql(table: "feeds" | "diapers", column: "started_at" | "at", daySql: string): string {
  const stamp = `replace(substr(${column}, 1, 19), 'T', ' ')`;
  return `select avg((julianday(curr) - julianday(prev)) * 1440.0) as gap
    from (
      select
        ${stamp} as curr,
        lag(${stamp}) over (order by ${column}) as prev,
        ${daySql} as curr_day,
        lag(${daySql}) over (order by ${column}) as prev_day
      from ${table}
      where baby_id = ? and deleted_at is null and ${daySql} >= ? and ${daySql} <= ?
    )
    where prev is not null
      and prev_day is not null
      and julianday(curr) >= julianday(prev)
      and julianday(curr_day) - julianday(prev_day) between 0 and 1
      and (julianday(curr) - julianday(prev)) * 1440.0 <= 720`;
}

export function getRepository(): Promise<Repository> {
  opening ??= openRepository().catch((error: unknown) => {
    opening = null;
    throw error;
  });
  return opening;
}

async function openRepository(): Promise<Repository> {
  const db = await SQLite.openDatabaseAsync("feeding-tracker.db");
  try {
    await db.execAsync("PRAGMA journal_mode = WAL;");
  } catch {
    // The web WASM build may not support WAL. The default journal still persists.
  }
  await db.execAsync(SCHEMA);
  await ensureOutboxColumns(db);
  await dropWeightSourceColumn(db);
  await ensureTextColumn(db, "babies", "created_by");
  await ensureTextColumn(db, "feeds", "created_by");
  await ensureTextColumn(db, "weights", "created_by");
  await ensureTextColumn(db, "heights", "created_by");
  return new SqliteRepository(db);
}

async function ensureOutboxColumns(db: SQLite.SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>("pragma table_info(outbox)");
  const names = new Set(columns.map((column) => column.name));
  if (!names.has("attempts")) {
    await db.execAsync("alter table outbox add column attempts integer not null default 0");
  }
  if (!names.has("next_attempt_at")) {
    await db.execAsync("alter table outbox add column next_attempt_at text");
  }
}

async function ensureTextColumn(db: SQLite.SQLiteDatabase, table: string, column: string): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>(`pragma table_info(${table})`);
  if (columns.some((item) => item.name === column)) return;
  await db.execAsync(`alter table ${table} add column ${column} text`);
}

/**
 * Older builds stored home vs clinic on each weigh-in.
 * Rebuild the table without that column and copy every existing row across.
 */
async function dropWeightSourceColumn(db: SQLite.SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>("pragma table_info(weights)");
  if (!columns.some((column) => column.name === "source")) return;
  await db.withTransactionAsync(async () => {
    await db.execAsync(`
      create table weights_next (
        id text primary key not null,
        household_id text not null,
        baby_id text not null,
        measured_on text not null,
        weight_g integer not null,
        note text,
        created_at text not null,
        updated_at text not null,
        deleted_at text
      );
      insert into weights_next (
        id, household_id, baby_id, measured_on, weight_g, note, created_at, updated_at, deleted_at
      )
      select id, household_id, baby_id, measured_on, weight_g, note, created_at, updated_at, deleted_at
      from weights;
      drop table weights;
      alter table weights_next rename to weights;
      create index if not exists weights_baby_day on weights (baby_id, measured_on);
      create index if not exists weights_household_updated on weights (household_id, updated_at);
    `);
  });
}

export function isSide(value: string): value is Side {
  return value === "left" || value === "right";
}
