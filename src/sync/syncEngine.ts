import type { LocalStore } from "@/data/localStore";
import { normalizeInviteCode } from "@/sync/config";
import { isJwtError, isMissingFromSchema, isRetryableAuthError, ServerOutdatedError } from "@/sync/errors";
import { displayNameFor, rememberHousehold, resolveHousehold } from "@/sync/household";
import { clearPendingInvite } from "@/sync/pendingInvite";
import { pullHousehold } from "@/sync/pull";
import { createCoalescedQueue } from "@/sync/queue";
import type { HouseholdChoice, HouseholdMember, Invite, Remote, SyncUser } from "@/sync/remote";
import { deferredFlushDelayMs, OUTBOX_WATCH_MS, retryAfterFailureMs } from "@/sync/retry";
import { uploadOutbox } from "@/sync/upload";

export type SyncPhase = "signed-out" | "offline" | "syncing" | "idle" | "error";

export type SyncSnapshot = {
  phase: SyncPhase;
  userId: string | null;
  email: string | null;
  lastSyncedAt: string | null;
  message: string | null;
  members: HouseholdMember[];
  /** Edits in the active household that the server does not have yet. */
  pending: number;
  /** The part of `pending` the server refused. They are retried; the rest of the log still syncs. */
  deferred: number;
};

export type SyncHooks = {
  /** Called when a sync changed rows or the active household. */
  reload: () => Promise<void>;
  onStatus: (snapshot: SyncSnapshot) => void;
};

export type SyncEngineDeps = {
  store: LocalStore;
  remote: Remote;
  hooks: SyncHooks;
  now: () => number;
  isOnline: () => Promise<boolean>;
  /** Run once after a delay. Returns a cancel function. */
  schedule: (run: () => void, delayMs: number) => () => void;
  /** Listen for the household's changes, or for nothing. Called on every cycle; repeats are ignored. */
  watch: (householdId: string | null) => void;
};

export type SyncEngine = ReturnType<typeof createSyncEngine>;

/**
 * One sync cycle: settle which household is active, pull, close duplicate timers, upload.
 * Cycles never overlap. The phone database is always usable; a failed cycle leaves the
 * outbox as it was and tries again later.
 */
export function createSyncEngine({ store, remote, hooks, now, isOnline, schedule, watch }: SyncEngineDeps) {
  const coalesce = createCoalescedQueue();
  let lastJob: Promise<unknown> = Promise.resolve();
  let snapshot: SyncSnapshot = {
    phase: "signed-out",
    userId: null,
    email: null,
    lastSyncedAt: null,
    message: null,
    members: [],
    pending: 0,
    deferred: 0,
  };
  let failures = 0;
  let cancelRetry: (() => void) | null = null;
  let stopped = false;

  /** Cycles and household changes run one at a time, so neither sees the other half done. */
  function serialize<T>(job: () => Promise<T>): Promise<T> {
    const run = lastJob.then(job);
    lastJob = run.catch(() => undefined);
    return run;
  }

  /** Requests that arrive during a cycle share the one that follows it. */
  function enqueueCycle(): Promise<void> {
    return coalesce(() => serialize(cycle));
  }

  async function publish(change: Partial<SyncSnapshot>): Promise<void> {
    const queued = await store.listOutbox(await store.getHouseholdId());
    snapshot = {
      ...snapshot,
      lastSyncedAt: await store.getSetting("lastSyncedAt"),
      pending: queued.length,
      deferred: queued.filter((entry) => entry.attempts > 0).length,
      message: null,
      ...change,
    };
    if (!stopped) hooks.onStatus(snapshot);
  }

  function retryIn(delayMs: number): void {
    cancelRetry?.();
    cancelRetry = stopped ? null : schedule(request, delayMs);
  }

  async function fail(error: unknown): Promise<void> {
    failures += 1;
    await publish({ phase: "error", message: error instanceof Error ? error.message : messageOf(error) });
    retryIn(retryAfterFailureMs(failures));
  }

  async function currentUser(): Promise<SyncUser> {
    const user = await remote.currentUser();
    if (!user) throw new Error("signed-out");
    return user;
  }

  async function cycle(): Promise<void> {
    cancelRetry?.();
    cancelRetry = null;
    const online = await isOnline();
    let user: SyncUser | null;
    try {
      user = await remote.currentUser();
    } catch (error) {
      // A refresh that failed on the network leaves the account signed in.
      if (isRetryableAuthError(error)) return online ? fail(error) : publish({ phase: "offline" });
      user = null;
    }
    if (!user) {
      failures = 0;
      watch(null);
      return publish({ phase: "signed-out", userId: null, email: null, members: [], deferred: 0 });
    }
    const account = { userId: user.id, email: user.email };
    // Another account's members must not show while this one's load.
    if (snapshot.userId !== user.id) snapshot = { ...snapshot, members: [] };
    if (!online) {
      retryIn(OUTBOX_WATCH_MS);
      return publish({ phase: "offline", ...account });
    }

    await publish({ phase: "syncing", ...account });
    try {
      const members = await withFreshSession(() => syncHousehold(user));
      failures = 0;
      await store.setSetting("lastSyncedAt", new Date(now()).toISOString());
      await publish({ phase: "idle", members });
      await retryDeferred();
    } catch (error) {
      await fail(isMissingFromSchema(error) ? new ServerOutdatedError() : error);
    }
  }

  async function syncHousehold(user: SyncUser): Promise<HouseholdMember[]> {
    const shown = await store.getHouseholdId();
    let changed = false;
    try {
      const householdId = await resolveHousehold(store, remote, user);
      changed = (await store.getHouseholdId()) !== shown;
      watch(householdId);
      if (!householdId) return [];
      if (await pullHousehold(store, remote, householdId)) changed = true;
      const baby = await store.getBaby();
      if (baby && (await store.closeOlderTimers(baby.id, new Date(now()).toISOString()))) changed = true;
      if (await uploadOutbox(store, remote, householdId, user.id, now)) changed = true;
      return await remote.listMembers(householdId);
    } finally {
      // Also after a failure: whatever was stored before it is on the phone.
      if (changed && !stopped) await hooks.reload();
    }
  }

  /** The access token can expire between the session check and a request. Refresh it once. */
  async function withFreshSession<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (!isJwtError(error)) throw error;
      await remote.refreshSession();
      return work();
    }
  }

  async function retryDeferred(): Promise<void> {
    const queued = await store.listOutbox(await store.getHouseholdId());
    const retries = queued.flatMap((entry) => (entry.nextAttemptAt ? [entry.nextAttemptAt] : []));
    if (retries.length > 0) retryIn(deferredFlushDelayMs(now(), retries));
  }

  function request(): void {
    if (!stopped) void enqueueCycle();
  }

  function syncNow(): Promise<void> {
    failures = 0;
    return enqueueCycle();
  }

  return {
    syncNow,
    /** Sync soon without waiting for it. Resets the retry delay. */
    nudge(): void {
      failures = 0;
      request();
    },
    /** Update the count of unsent edits, for a write made between cycles. */
    refreshPending: () => publish({ phase: snapshot.phase, message: snapshot.message }),
    stop(): void {
      stopped = true;
      cancelRetry?.();
      watch(null);
    },

    async acceptInviteCode(code: string): Promise<void> {
      const normalized = normalizeInviteCode(code);
      if (!normalized) throw new Error("invite not found");
      const user = await currentUser();
      await serialize(async () => {
        const householdId = await remote.acceptInvite(normalized, displayNameFor(user.email));
        await clearPendingInvite(store);
        await showHousehold(user, householdId);
      });
      await syncOrThrow();
    },
    async createInvite(): Promise<Invite> {
      const user = await currentUser();
      // The first invite can come before the household exists on the server.
      const householdId = await serialize(() => resolveHousehold(store, remote, user));
      if (!householdId) throw new Error("no household");
      return remote.createInvite(householdId);
    },

    async listMyHouseholds(): Promise<HouseholdChoice[]> {
      const user = await remote.currentUser();
      return user ? remote.listHouseholds(user.id) : [];
    },
    /** Show another household this account belongs to. Edits queued for the current one wait there. */
    async activateHousehold(householdId: string): Promise<void> {
      const user = await currentUser();
      const households = await remote.listHouseholds(user.id);
      if (!households.some((household) => household.id === householdId)) throw new Error("not a member");
      await serialize(() => showHousehold(user, householdId));
      await syncOrThrow();
    },
    async removeMember(userId: string): Promise<void> {
      await currentUser();
      await remote.removeMember(await store.getHouseholdId(), userId);
      await syncNow();
    },
    /** Upload what is queued, then leave. The next cycle shows another household or an empty log. */
    async leaveHousehold(): Promise<void> {
      await currentUser();
      await syncOrThrow();
      await remote.leaveHousehold(await store.getHouseholdId());
      await syncNow();
    },
  };

  async function showHousehold(user: SyncUser, householdId: string): Promise<void> {
    await store.setSetting("householdId", householdId);
    await rememberHousehold(store, user.id, householdId);
    await hooks.reload();
  }

  async function syncOrThrow(): Promise<void> {
    await syncNow();
    if (snapshot.phase !== "idle") throw new Error(snapshot.message ?? snapshot.phase);
  }
}

function messageOf(error: unknown): string {
  const message = error && typeof error === "object" && "message" in error ? error.message : null;
  return typeof message === "string" && message ? message : "Sync failed";
}
