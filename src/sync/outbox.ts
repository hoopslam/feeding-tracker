import type { SyncEntity } from "@/sync/merge";
import { retryDelayMs } from "@/sync/retry";

export type OutboxAttempt = {
  entity: SyncEntity;
  entityId: string;
  attempts: number;
  nextAttemptAt: string | null;
};

export type OutboxKey = {
  entity: SyncEntity;
  entityId: string;
};

/** One row per entity id. A later local edit resets backoff instead of appending a second op. */
export function coalesceOutbox(items: readonly OutboxAttempt[], key: OutboxKey): OutboxAttempt[] {
  const index = items.findIndex((row) => row.entity === key.entity && row.entityId === key.entityId);
  if (index < 0) return [...items, { entity: key.entity, entityId: key.entityId, attempts: 0, nextAttemptAt: null }];
  const next = items.slice();
  next[index] = { ...items[index], attempts: 0, nextAttemptAt: null };
  return next;
}

export function partitionOutbox<T extends { nextAttemptAt: string | null }>(
  items: readonly T[],
  nowIso: string,
): { due: T[]; deferred: T[] } {
  const due: T[] = [];
  const deferred: T[] = [];
  for (const item of items) {
    if (item.nextAttemptAt && item.nextAttemptAt > nowIso) deferred.push(item);
    else due.push(item);
  }
  return { due, deferred };
}

export function postponeOutbox<T extends OutboxAttempt>(item: T, nowIso: string): T {
  const attempts = item.attempts + 1;
  const nextAttemptAt = new Date(Date.parse(nowIso) + retryDelayMs(attempts)).toISOString();
  return { ...item, attempts, nextAttemptAt };
}

type ErrorShape = { message: string; code: string; status: number; name: string };

function readError(error: unknown): ErrorShape {
  if (!error || typeof error !== "object") return { message: "", code: "", status: 0, name: "" };
  const row = error as { message?: unknown; code?: unknown; status?: unknown; name?: unknown };
  return {
    message: typeof row.message === "string" ? row.message.toLowerCase() : "",
    code: typeof row.code === "string" ? row.code : "",
    status: typeof row.status === "number" ? row.status : 0,
    name: typeof row.name === "string" ? row.name : "",
  };
}

/** Network, auth, and server failures pause the cycle. Constraint and permission errors belong to one op. */
export function isTransientSyncError(error: unknown): boolean {
  const row = readError(error);
  if (row.name === "AuthRetryableFetchError") return true;
  if (row.status === 408 || row.status === 429 || row.status >= 500 || row.status === 401) return true;
  if (row.code === "PGRST301" || row.code === "PGRST303" || row.code === "23505") return true;
  if (row.message.includes("jwt") || row.message.includes("not authenticated")) return true;
  if (/^(22|23)/.test(row.code)) return false;
  if (row.code === "42501") return false;
  if (
    row.message.includes("network") ||
    row.message.includes("fetch") ||
    row.message.includes("timeout") ||
    row.message.includes("offline")
  ) {
    return true;
  }
  if (row.status >= 400 && row.status < 500) return false;
  return true;
}

export function failureDisposition(error: unknown): "pause-queue" | "skip-op" {
  return isTransientSyncError(error) ? "pause-queue" : "skip-op";
}

export function isJwtError(error: unknown): boolean {
  const row = readError(error);
  if (row.code === "PGRST301" || row.code === "PGRST303" || row.status === 401) return true;
  return row.message.includes("jwt") || row.message.includes("not authenticated");
}
