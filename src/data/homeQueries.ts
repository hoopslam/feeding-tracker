/**
 * Home reads these with LIMIT/OFFSET (or a local-day range), not by loading the log.
 * The page queries ask for one extra row so the caller can set `hasMore`.
 */

export const FEED_PAGE_SQL =
  "select * from feeds where baby_id = ? and deleted_at is null order by started_at desc, id desc limit ? offset ?";

export const FEEDS_BETWEEN_SQL =
  "select * from feeds where baby_id = ? and deleted_at is null and started_at >= ? and started_at < ? order by started_at desc, id desc";

export const SLEEP_PAGE_SQL =
  "select * from sleeps where baby_id = ? and deleted_at is null order by started_at desc, id desc limit ? offset ?";

export const DIAPER_PAGE_SQL =
  "select * from diapers where baby_id = ? and deleted_at is null order by at desc, id desc limit ? offset ?";

export const ACTIVITY_PAGE_SQL = `select kind, id, at from (
  select 'feed' as kind, id, started_at as at from feeds where baby_id = ? and deleted_at is null
  union all
  select 'diaper' as kind, id, at from diapers where baby_id = ? and deleted_at is null
  union all
  select 'sleep' as kind, id, started_at as at from sleeps where baby_id = ? and deleted_at is null
) as activity
order by at desc, id desc
limit ? offset ?`;

export const DIAPER_DAY_COUNT_SQL = `select
  coalesce(sum(case when kind = 'pee' or kind = 'both' then 1 else 0 end), 0) as wet,
  coalesce(sum(case when kind = 'poop' or kind = 'both' then 1 else 0 end), 0) as poop
from diapers
where baby_id = ? and deleted_at is null and at >= ? and at < ?`;

export function assertPage(limit: number, offset: number): void {
  if (!Number.isInteger(limit) || limit < 1 || limit > 5000) throw new Error("limit");
  if (!Number.isInteger(offset) || offset < 0) throw new Error("offset");
}
