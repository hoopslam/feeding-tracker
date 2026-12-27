import type { SyncSnapshot } from "@/sync/engine";

export type SyncChipState =
  | { kind: "local" }
  | { kind: "waiting"; pending: number }
  | { kind: "synced" }
  | { kind: "attention" };

/** The one-word answer to "does the other phone have this?" */
export function syncChipState(
  account: Pick<SyncSnapshot, "phase" | "lastSyncedAt" | "pending" | "deferred">,
): SyncChipState {
  // Signed out after having synced means the session was lost, not that nobody signed in.
  if (account.phase === "signed-out") return { kind: account.lastSyncedAt ? "attention" : "local" };
  if (account.phase === "error" || account.deferred > 0) return { kind: "attention" };
  if (account.pending > 0 || account.phase === "offline" || !account.lastSyncedAt) {
    return { kind: "waiting", pending: account.pending };
  }
  return { kind: "synced" };
}
