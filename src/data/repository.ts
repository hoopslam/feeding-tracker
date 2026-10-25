import type { Baby, Feed, WeightEntry } from "@/domain/types";

/**
 * Phone-local store. Screens depend on this interface, not on SQLite.
 *
 * The next milestone can wrap it with a sync decorator: row ids are already
 * client UUIDs, deletes set `deleted_at`, and `updated_at` is on every row
 * for last-write-wins. Supabase is not connected in this prototype.
 */
export interface Repository {
  getHouseholdId(): Promise<string>;
  getSetting(key: string): Promise<string | null>;
  setSetting(key: string, value: string): Promise<void>;
  getBaby(): Promise<Baby | null>;
  saveBaby(baby: Baby): Promise<void>;
  listFeeds(babyId: string): Promise<Feed[]>;
  saveFeed(feed: Feed): Promise<void>;
  softDeleteFeed(id: string, atIso: string): Promise<void>;
  listWeights(babyId: string): Promise<WeightEntry[]>;
  saveWeight(weight: WeightEntry): Promise<void>;
  softDeleteWeight(id: string, atIso: string): Promise<void>;
  /** Every baby, feed, and weight row, including soft-deleted ones. */
  exportRows(): Promise<{ babies: Baby[]; feeds: Feed[]; weights: WeightEntry[] }>;
}
