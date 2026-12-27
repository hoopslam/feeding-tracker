import type { Baby, Diaper, Feed, HeightEntry, Sleep, WeightEntry } from "@/domain/types";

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

export type SessionWrite =
  | { kind: "feed"; row: Feed }
  | { kind: "sleep"; row: Sleep }
  | { kind: "diaper"; row: Diaper };

/**
 * Phone-local store. Screens depend on this interface, not on SQLite.
 *
 * Every write commits together with an outbox entry, which the sync engine uploads
 * when someone is signed in and online.
 */
export interface Repository {
  getHouseholdId(): Promise<string>;
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  getBaby(): Promise<Baby | null>;
  saveBaby(baby: Baby): Promise<void>;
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
  saveFeed(feed: Feed): Promise<void>;
  /** All of these rows or none, queued for upload in the same order. */
  commitBatch(items: readonly SessionWrite[]): Promise<void>;
  /** Leaves only the newest-started feed or sleep running. Older ones end when the next one started. */
  keepNewestOpen(babyId: string, nowIso: string): Promise<void>;
  softDeleteFeed(id: string, atIso: string): Promise<void>;
  listWeights(babyId: string): Promise<WeightEntry[]>;
  getWeightById(id: string): Promise<WeightEntry | null>;
  saveWeight(weight: WeightEntry): Promise<void>;
  softDeleteWeight(id: string, atIso: string): Promise<void>;
  listHeights(babyId: string): Promise<HeightEntry[]>;
  getHeightById(id: string): Promise<HeightEntry | null>;
  saveHeight(height: HeightEntry): Promise<void>;
  softDeleteHeight(id: string, atIso: string): Promise<void>;
  listDiapers(babyId: string): Promise<Diaper[]>;
  /** Newest first. `limit` is the page size; the query reads one extra row for `hasMore`. */
  listDiapersPage(babyId: string, limit: number, offset: number): Promise<PageResult<Diaper>>;
  /** Newest feed, diaper, or sleep first. One extra row sets `hasMore`. */
  listActivityPage(babyId: string, limit: number, offset: number): Promise<PageResult<ActivityItem>>;
  /** Wet and poop counts for changes in `[startIso, endIso)`. Both counts as one of each. */
  countDiapersBetween(babyId: string, startIso: string, endIso: string): Promise<{ wet: number; poop: number }>;
  getDiaperById(id: string): Promise<Diaper | null>;
  saveDiaper(row: Diaper): Promise<void>;
  softDeleteDiaper(id: string, atIso: string): Promise<void>;
  listSleeps(babyId: string): Promise<Sleep[]>;
  listSleepsPage(babyId: string, limit: number, offset: number): Promise<PageResult<Sleep>>;
  getSleepById(id: string): Promise<Sleep | null>;
  saveSleep(row: Sleep): Promise<void>;
  softDeleteSleep(id: string, atIso: string): Promise<void>;
}
