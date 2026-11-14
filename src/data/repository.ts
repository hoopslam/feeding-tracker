import type { Baby, Diaper, Feed, HeightEntry, Sleep, Todo, VaccineRecord, WeightEntry } from "@/domain/types";
import type { SyncEntity } from "@/sync/merge";

export type ActivityItem =
  | { kind: "feed"; at: string; feed: Feed }
  | { kind: "diaper"; at: string; diaper: Diaper }
  | { kind: "sleep"; at: string; sleep: Sleep };

export type PageResult<T> = {
  rows: T[];
  hasMore: boolean;
};

export type ActivityStats = {
  feedCount: number;
  feedDays: number;
  /** Average minutes between feed starts. Null when fewer than two feeds. */
  feedGapMin: number | null;
  /** Start-to-start feeds in the window, skipping empty days and gaps over 12 hours. */
  avgFeedGapMin: number | null;
  /** Start-to-start changes, with the same empty-day and 12-hour rules. */
  avgChangeGapMin: number | null;
  /** Previous sleep end to the next sleep start. Empty days are skipped. Null when there is no pair. */
  avgAwakeMin: number | null;
  bottleMl: number;
  bottleDays: number;
  sleepGapMin: number | null;
  sleepHours: number;
  sleepDays: number;
  longestSleepHours: number | null;
  changeCount: number;
  changeDays: number;
};

export type OutboxEntry = {
  entity: SyncEntity;
  entityId: string;
  attempts: number;
  nextAttemptAt: string | null;
  /** Insert order. End-then-start commits enqueue the ended row first. */
  seq: number;
};

export type SessionWrite =
  | { kind: "feed"; row: Feed }
  | { kind: "sleep"; row: Sleep }
  | { kind: "diaper"; row: Diaper };

/**
 * Phone-local store. Screens depend on this interface, not on SQLite.
 *
 * Local writes also land in `outbox`. The sync engine pushes that queue
 * when a session is online. Pass `{ enqueue: false }` when applying a remote row.
 */
export interface Repository {
  getHouseholdId(): Promise<string>;
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  getBaby(): Promise<Baby | null>;
  getBabyById(id: string): Promise<Baby | null>;
  saveBaby(baby: Baby, options?: { enqueue?: boolean }): Promise<void>;
  listFeeds(babyId: string): Promise<Feed[]>;
  /** Newest first. `limit` is the page size; the query reads one extra row for `hasMore`. */
  listFeedsPage(babyId: string, limit: number, offset: number): Promise<PageResult<Feed>>;
  /** Feeds whose start falls in `[startIso, endIso)`. */
  listFeedsStartedBetween(babyId: string, startIso: string, endIso: string): Promise<Feed[]>;
  /** Bottle ml per local day, inclusive. Grouped in SQL. */
  dailyBottleMl(babyId: string, startDate: string, endDate: string): Promise<{ date: string; ml: number }[]>;
  /** Wet and dirty counts per local day. A mixed change counts as one of each. Grouped in SQL. */
  dailyChangeCounts(babyId: string, startDate: string, endDate: string): Promise<{ date: string; wet: number; poop: number }[]>;
  /** Sleep hours overlapping each local day. Midnight crossings are split. Grouped in SQL. */
  dailySleepHours(babyId: string, startDate: string, endDate: string, nowIso: string): Promise<{ date: string; hours: number }[]>;
  /** Counts and averages for the Data stats card. Event totals come from SQL aggregates. */
  activityStats(babyId: string, startDate: string, endDate: string, nowIso: string): Promise<ActivityStats>;
  getFeedById(id: string): Promise<Feed | null>;
  saveFeed(feed: Feed, options?: { enqueue?: boolean }): Promise<void>;
  /** One transaction: write these rows, then enqueue them in the same order. */
  commitBatch(items: readonly SessionWrite[]): Promise<void>;
  /** Ends older open breast, bottle, and sleep rows so one of each type stays open. */
  keepNewestOpen(babyId: string, nowIso: string): Promise<void>;
  softDeleteFeed(id: string, atIso: string): Promise<void>;
  listWeights(babyId: string): Promise<WeightEntry[]>;
  getWeightById(id: string): Promise<WeightEntry | null>;
  saveWeight(weight: WeightEntry, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteWeight(id: string, atIso: string): Promise<void>;
  listHeights(babyId: string): Promise<HeightEntry[]>;
  getHeightById(id: string): Promise<HeightEntry | null>;
  saveHeight(height: HeightEntry, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteHeight(id: string, atIso: string): Promise<void>;
  listDiapers(babyId: string): Promise<Diaper[]>;
  /** Newest first. `limit` is the page size; the query reads one extra row for `hasMore`. */
  listDiapersPage(babyId: string, limit: number, offset: number): Promise<PageResult<Diaper>>;
  /** Newest feed, diaper, or sleep first. One extra row sets `hasMore`. */
  listActivityPage(babyId: string, limit: number, offset: number): Promise<PageResult<ActivityItem>>;
  /** Wet and poop counts for changes in `[startIso, endIso)`. Both counts as one of each. */
  countDiapersBetween(babyId: string, startIso: string, endIso: string): Promise<{ wet: number; poop: number }>;
  getDiaperById(id: string): Promise<Diaper | null>;
  saveDiaper(row: Diaper, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteDiaper(id: string, atIso: string): Promise<void>;
  listSleeps(babyId: string): Promise<Sleep[]>;
  listSleepsPage(babyId: string, limit: number, offset: number): Promise<PageResult<Sleep>>;
  getSleepById(id: string): Promise<Sleep | null>;
  saveSleep(row: Sleep, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteSleep(id: string, atIso: string): Promise<void>;
  listVaccines(babyId: string): Promise<VaccineRecord[]>;
  getVaccineById(id: string): Promise<VaccineRecord | null>;
  saveVaccine(row: VaccineRecord, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteVaccine(id: string, atIso: string): Promise<void>;
  listTodos(babyId: string): Promise<Todo[]>;
  getTodoById(id: string): Promise<Todo | null>;
  saveTodo(row: Todo, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteTodo(id: string, atIso: string): Promise<void>;
  /** Every synced row, including soft-deleted ones. Used to upload a household. */
  listAllRows(): Promise<{
    babies: Baby[];
    feeds: Feed[];
    weights: WeightEntry[];
    heights: HeightEntry[];
    vaccines: VaccineRecord[];
    todos: Todo[];
    diapers: Diaper[];
    sleeps: Sleep[];
  }>;
  listOutbox(): Promise<OutboxEntry[]>;
  enqueueRow(entity: SyncEntity, entityId: string): Promise<void>;
  /** Postpone one op. The rest of the queue can still flush. */
  scheduleOutboxRetry(entity: SyncEntity, entityId: string, attempts: number, nextAttemptAt: string): Promise<void>;
  removeOutbox(entity: SyncEntity, entityId: string): Promise<void>;
  reassignHousehold(fromId: string, toId: string): Promise<void>;
}
