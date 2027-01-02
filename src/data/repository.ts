import type { Baby, Diaper, Feed, HeightEntry, Sleep, TummyTime, WeightEntry } from "@/domain/types";

export type SessionWrite =
  | { kind: "feed"; row: Feed }
  | { kind: "sleep"; row: Sleep }
  | { kind: "tummy"; row: TummyTime }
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
  /** Bottle ml per local day, inclusive. Grouped in SQL. */
  dailyBottleMl(babyId: string, startDate: string, endDate: string): Promise<{ date: string; ml: number }[]>;
  /** Wet and dirty counts per local day. A mixed change counts as one of each. Grouped in SQL. */
  dailyChangeCounts(babyId: string, startDate: string, endDate: string): Promise<{ date: string; changes: number; poop: number }[]>;
  /**
   * Sleep hours overlapping each local day. Midnight crossings are split. Grouped in SQL.
   * `countedHours` leaves out sleeps over the limit, for averages.
   */
  dailySleepHours(
    babyId: string,
    startDate: string,
    endDate: string,
    nowIso: string,
  ): Promise<{ date: string; hours: number; countedHours: number }[]>;
  getFeedById(id: string): Promise<Feed | null>;
  saveFeed(feed: Feed): Promise<void>;
  /** All of these rows or none, queued for upload in the same order. */
  commitBatch(items: readonly SessionWrite[]): Promise<void>;
  listWeights(babyId: string): Promise<WeightEntry[]>;
  saveWeight(weight: WeightEntry): Promise<void>;
  listHeights(babyId: string): Promise<HeightEntry[]>;
  saveHeight(height: HeightEntry): Promise<void>;
  listDiapers(babyId: string): Promise<Diaper[]>;
  getDiaperById(id: string): Promise<Diaper | null>;
  saveDiaper(row: Diaper): Promise<void>;
  softDeleteDiaper(id: string, atIso: string): Promise<void>;
  listTummies(babyId: string): Promise<TummyTime[]>;
  listSleeps(babyId: string): Promise<Sleep[]>;
  getSleepById(id: string): Promise<Sleep | null>;
  saveSleep(row: Sleep): Promise<void>;
}
