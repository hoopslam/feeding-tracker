type SyncPhase = "signed-out" | "offline" | "syncing" | "idle" | "error";

export type SyncStatusCopy =
  | { key: "syncSignedOut" }
  | { key: "offlineWillSync" }
  | { key: "syncSyncing" }
  | { key: "syncError" }
  | { key: "syncedJustNow" }
  | { key: "syncedMinutes"; minutes: number }
  | { key: "syncedHours"; hours: number }
  | { key: "syncedDays"; days: number }
  | { key: "syncNever" };

/** Small indicator for a later UI. `deferred` covers a row the queue skipped without failing the cycle. */
export function syncAttention(phase: SyncPhase, deferred = 0): "offline" | "error" | null {
  if (phase === "offline") return "offline";
  if (phase === "error" || deferred > 0) return "error";
  return null;
}

export function syncStatusCopy(
  phase: SyncPhase,
  lastSyncedAt: string | null,
  nowMs: number,
): SyncStatusCopy {
  if (phase === "signed-out") return { key: "syncSignedOut" };
  if (phase === "offline") return { key: "offlineWillSync" };
  if (phase === "syncing") return { key: "syncSyncing" };
  if (phase === "error") return { key: "syncError" };
  if (!lastSyncedAt) return { key: "syncNever" };
  const elapsed = nowMs - Date.parse(lastSyncedAt);
  if (!Number.isFinite(elapsed) || elapsed < 60_000) return { key: "syncedJustNow" };
  const minutes = Math.floor(elapsed / 60_000);
  if (minutes < 60) return { key: "syncedMinutes", minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return { key: "syncedHours", hours };
  return { key: "syncedDays", days: Math.floor(hours / 24) };
}
