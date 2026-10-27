import { useApp } from "@/state/AppState";
import type { SyncSnapshot } from "@/sync/engine";

/** Current sync snapshot. Home does not render it; a later indicator can. */
export function useSyncState(): SyncSnapshot {
  return useApp().account;
}
