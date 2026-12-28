import type { Database } from "@/data/database";
import { SLEEP_LIMIT_HOURS } from "@/domain/limits";

/** Read-only totals for the daily charts. Days are the phone's local calendar days. */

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
): Promise<{ date: string; hours: number; countedHours: number }[]> {
  const startLocal = `datetime(replace(substr(s.started_at, 1, 19), 'T', ' '), 'localtime')`;
  const endLocal = `datetime(replace(substr(coalesce(s.ended_at, ?), 1, 19), 'T', ' '), 'localtime')`;
  const inDay = `max(0.0, (
           julianday(min(datetime(days.day, '+1 day'), ${endLocal}))
           - julianday(max(datetime(days.day), ${startLocal}))
         ) * 24.0)`;
  // Whole seconds, because a difference of two Julian days is a hair off.
  const seconds = (value: string) => `cast(strftime('%s', substr(${value}, 1, 19)) as integer)`;
  const lasted = `(${seconds("coalesce(s.ended_at, ?)")} - ${seconds("s.started_at")})`;
  const rows = await db.getAllAsync<{ day: string; hours: number; counted: number }>(
    `with recursive days(day) as (
       select ?
       union all
       select date(day, '+1 day') from days where day < ?
     )
     select days.day as day,
       coalesce(sum(${inDay}), 0) as hours,
       coalesce(sum(case when ${lasted} <= ? * 3600 then ${inDay} else 0 end), 0) as counted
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
    nowIso,
    SLEEP_LIMIT_HOURS,
    nowIso,
    babyId,
    nowIso,
  );
  return rows.map((row) => ({ date: row.day, hours: Number(row.hours) || 0, countedHours: Number(row.counted) || 0 }));
}

/** Local calendar day for an ISO instant stored with a `T` and a `Z`. */
function localDaySql(column: string): string {
  return `date(replace(substr(${column}, 1, 19), 'T', ' '), 'localtime')`;
}
