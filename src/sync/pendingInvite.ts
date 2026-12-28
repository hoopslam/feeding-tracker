import type { LocalStore } from "@/data/localStore";
import { normalizeInviteCode } from "@/sync/config";

/**
 * A code from an invite link, kept to fill in the join screen after signing in.
 * It joins nothing by itself: anyone can send a link, so a person has to confirm it.
 */
const KEY = "pendingInviteCode";

export async function rememberInvite(store: LocalStore, code: string): Promise<void> {
  const normalized = normalizeInviteCode(code);
  if (normalized) await store.setSetting(KEY, normalized);
}

export async function pendingInvite(store: LocalStore): Promise<string | null> {
  return (await store.getSetting(KEY)) || null;
}

export function clearPendingInvite(store: LocalStore): Promise<void> {
  return store.setSetting(KEY, "");
}
