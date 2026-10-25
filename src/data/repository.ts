import type { Baby, Feed, WeightEntry } from "@/domain/types";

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
  getFeedById(id: string): Promise<Feed | null>;
  saveFeed(feed: Feed, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteFeed(id: string, atIso: string): Promise<void>;
  listWeights(babyId: string): Promise<WeightEntry[]>;
  getWeightById(id: string): Promise<WeightEntry | null>;
  saveWeight(weight: WeightEntry, options?: { enqueue?: boolean }): Promise<void>;
  softDeleteWeight(id: string, atIso: string): Promise<void>;
  /** Every baby, feed, and weight row, including soft-deleted ones. Used to upload a household. */
  listAllRows(): Promise<{ babies: Baby[]; feeds: Feed[]; weights: WeightEntry[] }>;
  listOutbox(): Promise<{ entity: "baby" | "feed" | "weight"; entityId: string }[]>;
  enqueueRow(entity: "baby" | "feed" | "weight", entityId: string): Promise<void>;
  removeOutbox(entity: "baby" | "feed" | "weight", entityId: string): Promise<void>;
  reassignHousehold(fromId: string, toId: string): Promise<void>;
}
