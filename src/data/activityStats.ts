import type { Database } from "@/data/database";
import type { ActivityStats } from "@/data/repository";

/** Read-only aggregates for the Home and Data charts. Days are the phone's local calendar days. */

export async function dailyBottleMl(db: Database, babyId: string, startDate: string, endDate: string): Promise<{ date: string; ml: number }[]> {
  const day = localDaySql("started_at");
  const rows = await db.getAllAsync<{ day: string; ml: number }>(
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

export async function dailyChangeCounts(
  db: Database,
  babyId: string,
  startDate: string,
  endDate: string,
): Promise<{ date: string; wet: number; poop: number }[]> {
  const day = localDaySql("at");
  const rows = await db.getAllAsync<{ day: string; wet: number; poop: number }>(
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

export async function dailySleepHours(
  db: Database,
  babyId: string,
  startDate: string,
  endDate: string,
  nowIso: string,
): Promise<{ date: string; hours: number }[]> {
  const startLocal = `datetime(replace(substr(s.started_at, 1, 19), 'T', ' '), 'localtime')`;
  const endLocal = `datetime(replace(substr(coalesce(s.ended_at, ?), 1, 19), 'T', ' '), 'localtime')`;
  const rows = await db.getAllAsync<{ day: string; hours: number }>(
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

export async function activityStats(db: Database, babyId: string, startDate: string, endDate: string, nowIso: string): Promise<ActivityStats> {
  const feedDay = localDaySql("started_at");
  const changeDay = localDaySql("at");
  const sleepStart = `datetime(replace(substr(started_at, 1, 19), 'T', ' '), 'localtime')`;
  const sleepEnd = `datetime(replace(substr(coalesce(ended_at, ?), 1, 19), 'T', ' '), 'localtime')`;
  const instant = `julianday(replace(substr(%COL%, 1, 19), 'T', ' '))`;
  const feedCountRow = await db.getFirstAsync<{ n: number }>(
    `select count(*) as n from feeds where baby_id = ? and deleted_at is null and ${feedDay} >= ? and ${feedDay} <= ?`,
    babyId,
    startDate,
    endDate,
  );
  const feedGapRow = await db.getFirstAsync<{ gap: number | null }>(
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
  const bottleRow = await db.getFirstAsync<{ ml: number }>(
    `select coalesce(sum(bottle_ml), 0) as ml from feeds
     where baby_id = ? and deleted_at is null and kind = 'bottle' and ended_at is not null
       and ${feedDay} >= ? and ${feedDay} <= ?`,
    babyId,
    startDate,
    endDate,
  );
  const sleepGapRow = await db.getFirstAsync<{ gap: number | null }>(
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
  const sleepRows = await dailySleepHours(db, babyId, startDate, endDate, nowIso);
  const longestRow = await db.getFirstAsync<{ hours: number | null }>(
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
  const changeRow = await db.getFirstAsync<{ n: number }>(
    `select count(*) as n from diapers where baby_id = ? and deleted_at is null and ${changeDay} >= ? and ${changeDay} <= ?`,
    babyId,
    startDate,
    endDate,
  );
  const sleepHours = sleepRows.reduce((sum, row) => sum + row.hours, 0);
  const feedDayRow = await db.getFirstAsync<{ n: number }>(
    `select count(distinct ${feedDay}) as n from feeds where baby_id = ? and deleted_at is null and ${feedDay} >= ? and ${feedDay} <= ?`,
    babyId,
    startDate,
    endDate,
  );
  const bottleDayRow = await db.getFirstAsync<{ n: number }>(
    `select count(distinct ${feedDay}) as n from feeds
     where baby_id = ? and deleted_at is null and kind = 'bottle' and ended_at is not null and coalesce(bottle_ml, 0) > 0
       and ${feedDay} >= ? and ${feedDay} <= ?`,
    babyId,
    startDate,
    endDate,
  );
  const changeDayRow = await db.getFirstAsync<{ n: number }>(
    `select count(distinct ${changeDay}) as n from diapers where baby_id = ? and deleted_at is null and ${changeDay} >= ? and ${changeDay} <= ?`,
    babyId,
    startDate,
    endDate,
  );
  const feedAvgRow = await db.getFirstAsync<{ gap: number | null }>(
    filteredGapSql("feeds", "started_at", feedDay),
    babyId,
    startDate,
    endDate,
  );
  const changeAvgRow = await db.getFirstAsync<{ gap: number | null }>(
    filteredGapSql("diapers", "at", changeDay),
    babyId,
    startDate,
    endDate,
  );
  const awakeRow = await db.getFirstAsync<{ gap: number | null }>(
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

/** Local calendar day for an ISO instant stored with a `T` and a `Z`. */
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
