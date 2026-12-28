import type { SyncSnapshot } from "@/sync/engine";

/** Stands in for the sync engine: signed in, with nothing to send. */

const SIGNED_IN: SyncSnapshot = {
  phase: "idle",
  userId: "me",
  email: "parent@example.com",
  lastSyncedAt: null,
  message: null,
  members: [],
  pending: 0,
  deferred: 0,
};

export function startSync({ onStatus }: { onStatus: (snapshot: SyncSnapshot) => void }): () => void {
  onStatus(SIGNED_IN);
  return () => undefined;
}

export const acceptInviteCode = jest.fn(async () => undefined);
export const activateHousehold = jest.fn(async () => undefined);
export const clearPendingInvite = jest.fn(async () => undefined);
export const leaveHousehold = jest.fn(async () => undefined);
export const pendingInvite = jest.fn(async () => null);
export const rememberInvite = jest.fn(async () => undefined);
export const syncNow = jest.fn(async () => undefined);
