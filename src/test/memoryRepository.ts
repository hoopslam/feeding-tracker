import type { SessionWrite } from "@/data/repository";
import type { Baby, Diaper, Feed, HeightEntry, Sleep, TummyTime, WeightEntry } from "@/domain/types";

type Saved = { id: string; deletedAt: string | null };

function table<T extends Saved>() {
  const rows = new Map<string, T>();
  return {
    rows,
    save: (row: T) => void rows.set(row.id, row),
    list: () => [...rows.values()].filter((row) => row.deletedAt == null),
  };
}

const feeds = table<Feed>();
const sleeps = table<Sleep>();
const tummies = table<TummyTime>();
const diapers = table<Diaper>();
const weights = table<WeightEntry>();
const heights = table<HeightEntry>();
let baby: Baby | null = null;
let failures = 0;
const settings = new Map<string, string>();

/** Every write waits a tick, as SQLite does, and can be told to fail. */
async function write(save: () => void): Promise<void> {
  await Promise.resolve();
  if (failures > 0) {
    failures -= 1;
    throw new Error("disk full");
  }
  save();
}

/** The parts of the repository that the tested screens use. */
export const memoryRepository = {
  getHouseholdId: async () => "house",
  getSetting: async (key: string) => settings.get(key) ?? null,
  setSetting: async (key: string, value: string) => void settings.set(key, value),
  getBaby: async () => baby,
  listFeeds: async () => feeds.list(),
  listSleeps: async () => sleeps.list(),
  listTummies: async () => tummies.list(),
  listDiapers: async () => diapers.list(),
  listWeights: async () => weights.list(),
  listHeights: async () => heights.list(),
  dailyBottleMl: async () => [],
  dailyChangeCounts: async () => [],
  dailySleepHours: async () => [],
  saveWeight: (row: WeightEntry) => write(() => weights.save(row)),
  commitBatch: (writes: readonly SessionWrite[]) =>
    write(() => {
      for (const item of writes) {
        if (item.kind === "feed") feeds.save(item.row);
        else if (item.kind === "sleep") sleeps.save(item.row);
        else if (item.kind === "tummy") tummies.save(item.row);
        else diapers.save(item.row);
      }
    }),
};

export const saved = {
  feeds: feeds.list,
  sleeps: sleeps.list,
  tummies: tummies.list,
  diapers: diapers.list,
  weights: weights.list,
};

/** Entries that were logged before the app opened. */
export const seed = {
  feeds: (...rows: Feed[]) => rows.forEach(feeds.save),
  sleeps: (...rows: Sleep[]) => rows.forEach(sleeps.save),
  tummies: (...rows: TummyTime[]) => rows.forEach(tummies.save),
  diapers: (...rows: Diaper[]) => rows.forEach(diapers.save),
  setting: (key: string, value: string) => void settings.set(key, value),
};

export function failNextWrite(): void {
  failures = 1;
}

/** An empty log for an invented baby. */
export function resetRepository(): void {
  for (const each of [feeds, sleeps, tummies, diapers, weights, heights]) each.rows.clear();
  failures = 0;
  settings.clear();
  const createdAt = "2026-10-20T12:00:00.000Z";
  baby = {
    id: "baby",
    householdId: "house",
    name: "Mina",
    sex: "female",
    birthDate: "2026-10-20",
    birthTime: null,
    birthWeightG: 3300,
    createdAt,
    updatedAt: createdAt,
    deletedAt: null,
  };
}
