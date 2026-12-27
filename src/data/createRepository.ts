import { activityStats, dailyBottleMl, dailyChangeCounts, dailySleepHours } from "@/data/activityStats";
import type { Database, SqlValue } from "@/data/database";
import { ENTITIES, fromLocal, type ColumnValues, type EntityRows, type SyncEntity } from "@/data/entities";
import {
  ACTIVITY_PAGE_SQL,
  assertPage,
  DIAPER_DAY_COUNT_SQL,
  DIAPER_PAGE_SQL,
  FEED_PAGE_SQL,
  FEEDS_BETWEEN_SQL,
  SLEEP_PAGE_SQL,
} from "@/data/homeQueries";
import type { LocalStore } from "@/data/localStore";
import type { ActivityItem, PageResult, Repository } from "@/data/repository";

/** The screens' view of the phone database. Edits go through `store`, which queues them for upload. */
export function createRepository(db: Database, store: LocalStore): Repository {
  const select = async <E extends SyncEntity>(
    entity: E,
    sql: string,
    ...params: SqlValue[]
  ): Promise<EntityRows[E][]> => (await db.getAllAsync<ColumnValues>(sql, ...params)).map((row) => fromLocal(entity, row));

  /** One row past the page says whether there is another. */
  const selectPage = async <E extends SyncEntity>(
    entity: E,
    sql: string,
    babyId: string,
    limit: number,
    offset: number,
  ): Promise<PageResult<EntityRows[E]>> => {
    assertPage(limit, offset);
    const rows = await select(entity, sql, babyId, limit + 1, offset);
    return { rows: rows.slice(0, limit), hasMore: rows.length > limit };
  };

  const selectByIds = async <E extends SyncEntity>(entity: E, ids: string[]): Promise<Map<string, EntityRows[E]>> => {
    if (ids.length === 0) return new Map();
    const places = ids.map(() => "?").join(", ");
    const rows = await select(entity, `select * from ${ENTITIES[entity].table} where id in (${places})`, ...ids);
    return new Map(rows.map((row) => [row.id, row]));
  };

  return {
    getHouseholdId: () => store.getHouseholdId(),
    getSetting: (key) => store.getSetting(key),
    setSetting: (key, value) => store.setSetting(key, value),
    commitBatch: (items) => store.commitBatch(items),
    async keepNewestOpen(babyId, nowIso) {
      await store.closeOlderTimers(babyId, nowIso);
    },

    getBaby: () => store.getBaby(),
    saveBaby: (row) => store.save("baby", row),

    listFeeds: (babyId) =>
      select("feed", "select * from feeds where baby_id = ? and deleted_at is null order by started_at desc", babyId),
    listFeedsPage: (babyId, limit, offset) => selectPage("feed", FEED_PAGE_SQL, babyId, limit, offset),
    listFeedsStartedBetween: (babyId, startIso, endIso) => select("feed", FEEDS_BETWEEN_SQL, babyId, startIso, endIso),
    getFeedById: (id) => store.read("feed", id),
    saveFeed: (row) => store.save("feed", row),
    softDeleteFeed: (id, atIso) => store.softDelete("feed", id, atIso),

    listDiapers: (babyId) =>
      select("diaper", "select * from diapers where baby_id = ? and deleted_at is null order by at desc", babyId),
    listDiapersPage: (babyId, limit, offset) => selectPage("diaper", DIAPER_PAGE_SQL, babyId, limit, offset),
    getDiaperById: (id) => store.read("diaper", id),
    saveDiaper: (row) => store.save("diaper", row),
    softDeleteDiaper: (id, atIso) => store.softDelete("diaper", id, atIso),
    async countDiapersBetween(babyId, startIso, endIso) {
      const row = await db.getFirstAsync<{ wet: number; poop: number }>(DIAPER_DAY_COUNT_SQL, babyId, startIso, endIso);
      return { wet: row?.wet ?? 0, poop: row?.poop ?? 0 };
    },

    listSleeps: (babyId) =>
      select("sleep", "select * from sleeps where baby_id = ? and deleted_at is null order by started_at desc", babyId),
    listSleepsPage: (babyId, limit, offset) => selectPage("sleep", SLEEP_PAGE_SQL, babyId, limit, offset),
    getSleepById: (id) => store.read("sleep", id),
    saveSleep: (row) => store.save("sleep", row),
    softDeleteSleep: (id, atIso) => store.softDelete("sleep", id, atIso),

    listWeights: (babyId) =>
      select("weight", "select * from weights where baby_id = ? and deleted_at is null order by measured_on asc", babyId),
    getWeightById: (id) => store.read("weight", id),
    saveWeight: (row) => store.save("weight", row),
    softDeleteWeight: (id, atIso) => store.softDelete("weight", id, atIso),

    listHeights: (babyId) =>
      select("height", "select * from heights where baby_id = ? and deleted_at is null order by measured_on asc", babyId),
    getHeightById: (id) => store.read("height", id),
    saveHeight: (row) => store.save("height", row),
    softDeleteHeight: (id, atIso) => store.softDelete("height", id, atIso),

    async listActivityPage(babyId, limit, offset) {
      assertPage(limit, offset);
      const index = await db.getAllAsync<{ kind: ActivityItem["kind"]; id: string; at: string }>(
        ACTIVITY_PAGE_SQL,
        babyId,
        babyId,
        babyId,
        limit + 1,
        offset,
      );
      const page = index.slice(0, limit);
      const idsOf = (kind: ActivityItem["kind"]) => page.filter((item) => item.kind === kind).map((item) => item.id);
      const [feeds, diapers, sleeps] = await Promise.all([
        selectByIds("feed", idsOf("feed")),
        selectByIds("diaper", idsOf("diaper")),
        selectByIds("sleep", idsOf("sleep")),
      ]);
      const rows = page.flatMap(({ kind, id, at }): ActivityItem[] => {
        const feed = kind === "feed" && feeds.get(id);
        if (feed) return [{ kind: "feed", at, feed }];
        const diaper = kind === "diaper" && diapers.get(id);
        if (diaper) return [{ kind: "diaper", at, diaper }];
        const sleep = kind === "sleep" && sleeps.get(id);
        return sleep ? [{ kind: "sleep", at, sleep }] : [];
      });
      return { rows, hasMore: index.length > limit };
    },

    dailyBottleMl: (babyId, startDate, endDate) => dailyBottleMl(db, babyId, startDate, endDate),
    dailyChangeCounts: (babyId, startDate, endDate) => dailyChangeCounts(db, babyId, startDate, endDate),
    dailySleepHours: (babyId, startDate, endDate, nowIso) => dailySleepHours(db, babyId, startDate, endDate, nowIso),
    activityStats: (babyId, startDate, endDate, nowIso) => activityStats(db, babyId, startDate, endDate, nowIso),
  };
}
