import { dailyBottleMl, dailyChangeCounts, dailySleepHours } from "@/data/dailyTotals";
import type { Database, SqlValue } from "@/data/database";
import { fromLocal, type ColumnValues, type EntityRows, type SyncEntity } from "@/data/entities";
import type { LocalStore } from "@/data/localStore";
import type { Repository } from "@/data/repository";

/** The screens' view of the phone database. Edits go through `store`, which queues them for upload. */
export function createRepository(db: Database, store: LocalStore): Repository {
  const select = async <E extends SyncEntity>(
    entity: E,
    sql: string,
    ...params: SqlValue[]
  ): Promise<EntityRows[E][]> => (await db.getAllAsync<ColumnValues>(sql, ...params)).map((row) => fromLocal(entity, row));

  return {
    getHouseholdId: () => store.getHouseholdId(),
    getSetting: (key) => store.getSetting(key),
    setSetting: (key, value) => store.setSetting(key, value),
    commitBatch: (items) => store.commitBatch(items),

    getBaby: () => store.getBaby(),
    saveBaby: (row) => store.save("baby", row),

    listFeeds: (babyId) =>
      select("feed", "select * from feeds where baby_id = ? and deleted_at is null order by started_at desc", babyId),
    getFeedById: (id) => store.read("feed", id),
    saveFeed: (row) => store.save("feed", row),

    listDiapers: (babyId) =>
      select("diaper", "select * from diapers where baby_id = ? and deleted_at is null order by at desc", babyId),
    getDiaperById: (id) => store.read("diaper", id),
    saveDiaper: (row) => store.save("diaper", row),
    softDeleteDiaper: (id, atIso) => store.softDelete("diaper", id, atIso),

    listSleeps: (babyId) =>
      select("sleep", "select * from sleeps where baby_id = ? and deleted_at is null order by started_at desc", babyId),
    getSleepById: (id) => store.read("sleep", id),
    saveSleep: (row) => store.save("sleep", row),

    listTummies: (babyId) =>
      select("tummy", "select * from tummy_times where baby_id = ? and deleted_at is null order by started_at desc", babyId),

    listWeights: (babyId) =>
      select("weight", "select * from weights where baby_id = ? and deleted_at is null order by measured_on asc", babyId),
    saveWeight: (row) => store.save("weight", row),

    listHeights: (babyId) =>
      select("height", "select * from heights where baby_id = ? and deleted_at is null order by measured_on asc", babyId),
    saveHeight: (row) => store.save("height", row),

    dailyBottleMl: (babyId, startDate, endDate) => dailyBottleMl(db, babyId, startDate, endDate),
    dailyChangeCounts: (babyId, startDate, endDate) => dailyChangeCounts(db, babyId, startDate, endDate),
    dailySleepHours: (babyId, startDate, endDate, nowIso) => dailySleepHours(db, babyId, startDate, endDate, nowIso),
  };
}
