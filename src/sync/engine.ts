import NetInfo from "@react-native-community/netinfo";
import { AppState } from "react-native";
import type { RealtimeChannel } from "@supabase/supabase-js";

import type { Repository } from "@/data/repository";
import { getRepository, setLocalWriteListener } from "@/data/sqliteRepository";
import type { Baby, BottleContents, Diaper, DiaperKind, Feed, FeedKind, HeightEntry, PoopColor, Segment, Sex, Sleep, Todo, VaccineRecord, WeightEntry } from "@/domain/types";
import { getSupabase } from "@/sync/client";
import { inviteLink } from "@/sync/config";
import { failureDisposition, isJwtError, partitionOutbox, postponeOutbox } from "@/sync/outbox";
import {
  advanceCursor,
  advanceWrite,
  compareStamp,
  initialUpload,
  nextCursor,
  planPull,
  pushDisposition,
  SYNC_PAGE_SIZE,
  type Stamp,
  type SyncCursor,
  type SyncEntity,
  type WritePhase,
} from "@/sync/merge";
import { createCoalescedQueue, SYNC_BURST_MS } from "@/sync/queue";
import { deferredFlushDelayMs, OUTBOX_WATCH_MS, planRetry } from "@/sync/retry";
import { isRetryableAuthError } from "@/sync/session";

const EPOCH = "1970-01-01T00:00:00.000Z";

export type SyncPhase = "signed-out" | "offline" | "syncing" | "idle" | "error";

export type HouseholdMember = {
  userId: string;
  role: "owner" | "caregiver";
  displayName: string;
};

export type SyncSnapshot = {
  phase: SyncPhase;
  email: string | null;
  lastSyncedAt: string | null;
  message: string | null;
  members: HouseholdMember[];
  /** Outbox rows postponed after a constraint or permission error. The cycle still finishes. */
  deferred: number;
};

type SyncHooks = {
  reload: () => Promise<void>;
  onStatus: (snapshot: SyncSnapshot) => void;
};

type Membership = {
  household_id: string;
  role: string;
  display_name: string;
};

const emptySnapshot = (): SyncSnapshot => ({
  phase: "signed-out",
  email: null,
  lastSyncedAt: null,
  message: null,
  members: [],
  deferred: 0,
});

const REALTIME_TABLES = ["babies", "feeds", "weights", "diapers", "household_members", "vaccine_records", "todos"] as const;

let hooks: SyncHooks | null = null;
let snapshot: SyncSnapshot = emptySnapshot();
const coalesce = createCoalescedQueue();
let channel: RealtimeChannel | null = null;
let sleepChannel: RealtimeChannel | null = null;
let heightChannel: RealtimeChannel | null = null;
let channelHousehold: string | null = null;
let realtimeTimer: ReturnType<typeof setTimeout> | null = null;
let retryTimer: ReturnType<typeof setTimeout> | null = null;
let writeTimer: ReturnType<typeof setTimeout> | null = null;
let failures = 0;
let generation = 0;
let subscribeChain: Promise<void> = Promise.resolve();
let stopListeners: (() => void) | null = null;
let wasOnline = true;

export function getSyncSnapshot(): SyncSnapshot {
  return snapshot;
}

function publish(next: Omit<SyncSnapshot, "deferred"> & { deferred?: number }): void {
  snapshot = { ...next, deferred: next.deferred ?? snapshot.deferred };
  hooks?.onStatus(snapshot);
}

export function startSync(nextHooks: SyncHooks): () => void {
  hooks = nextHooks;
  setLocalWriteListener(() => scheduleWriteNudge());
  const appState = AppState.addEventListener("change", (state) => {
    if (state === "active") {
      void getSupabase().auth.startAutoRefresh();
      resubscribeRealtime();
      nudgeSync();
      return;
    }
    void getSupabase().auth.stopAutoRefresh();
  });
  const network = NetInfo.addEventListener((state) => {
    const online = state.isConnected !== false && state.isInternetReachable !== false;
    const reconnected = online && !wasOnline;
    wasOnline = online;
    if (reconnected) {
      void getSupabase().auth.startAutoRefresh();
      resubscribeRealtime();
      nudgeSync();
      return;
    }
    if (!online) requestSync();
  });
  const auth = getSupabase().auth.onAuthStateChange(() => nudgeSync());
  void getSupabase().auth.startAutoRefresh();
  stopListeners = () => {
    appState.remove();
    network();
    auth.data.subscription.unsubscribe();
    if (realtimeTimer) clearTimeout(realtimeTimer);
    if (retryTimer) clearTimeout(retryTimer);
    if (writeTimer) clearTimeout(writeTimer);
    retryTimer = null;
    writeTimer = null;
    void getSupabase().auth.stopAutoRefresh();
    setLocalWriteListener(null);
    void stopRealtime();
  };
  nudgeSync();
  return () => {
    stopListeners?.();
    stopListeners = null;
    hooks = null;
  };
}

function scheduleWriteNudge(): void {
  if (writeTimer) clearTimeout(writeTimer);
  writeTimer = setTimeout(() => {
    writeTimer = null;
    nudgeSync();
  }, SYNC_BURST_MS);
}

export function requestSync(): void {
  if (!hooks) return;
  void enqueueCycle();
}

function nudgeSync(): void {
  failures = 0;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  requestSync();
}

export function syncNow(): Promise<void> {
  failures = 0;
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  return enqueueCycle();
}

export async function rememberInvite(code: string): Promise<void> {
  const normalized = normalizeCode(code);
  if (!normalized) return;
  const repository = await getRepository();
  await repository.setSetting("pendingInviteCode", normalized);
  requestSync();
}

export async function acceptInviteCode(code: string): Promise<void> {
  const normalized = normalizeCode(code);
  if (!normalized) throw new Error("invite not found");
  const session = (await getSupabase().auth.getSession()).data.session;
  const repository = await getRepository();
  await repository.setSetting("pendingInviteCode", normalized);
  if (!session) throw new Error("signed-out");
  await enqueueCycle();
  const stillPending = await repository.getSetting("pendingInviteCode");
  if (stillPending || snapshot.phase === "error") throw new Error(snapshot.message ?? "invite");
}

export type HouseholdChoice = { id: string; name: string };

export async function listMyHouseholds(): Promise<HouseholdChoice[]> {
  const session = (await getSupabase().auth.getSession()).data.session;
  if (!session?.user) return [];
  const { data, error } = await getSupabase()
    .from("household_members")
    .select("household_id, households(name)")
    .eq("user_id", session.user.id)
    .order("joined_at", { ascending: true });
  if (error) throw error;
  return (data ?? []).map((row) => {
    const record = row as { household_id: string; households: { name: string } | { name: string }[] | null };
    const linked = record.households;
    const name = Array.isArray(linked) ? linked[0]?.name : linked?.name;
    return { id: record.household_id, name: name || "Household" };
  });
}

/** Show another household this account already belongs to. Local rows stay; nothing is uploaded. */
export async function activateHousehold(householdId: string): Promise<void> {
  const session = (await getSupabase().auth.getSession()).data.session;
  if (!session?.user) throw new Error("signed-out");
  const memberships = await listMemberships(session.user.id);
  if (!memberships.some((member) => member.household_id === householdId)) throw new Error("not a member");
  const repository = await getRepository();
  await repository.setSetting("householdId", householdId);
  await dropForeignOutbox(repository, householdId);
  await enqueueCycle();
}

export async function createInvite(): Promise<{ code: string; expiresAt: string; link: string }> {
  await requireSignedIn();
  await enqueueCycle();
  await requireSignedIn();
  const { data, error } = await getSupabase().rpc("create_invite");
  if (error) throw error;
  const body = data as { code?: string; expires_at?: string } | null;
  if (!body?.code) throw new Error("no household");
  return {
    code: body.code,
    expiresAt: body.expires_at ?? "",
    link: inviteLink(body.code),
  };
}

function enqueueCycle(): Promise<void> {
  return coalesce(() => cycle());
}

async function cycle(retriedJwt = false): Promise<void> {
  const repository = await getRepository();
  const sessionResult = await getSupabase().auth.getSession();
  const session = sessionResult.data.session;
  const lastSyncedAt = await repository.getSetting("lastSyncedAt");
  if (!session?.user) {
    if (isRetryableAuthError(sessionResult.error)) {
      const online = await isOnline();
      const message =
        sessionResult.error instanceof Error ? sessionResult.error.message : "Sync failed";
      publish({
        phase: online ? "error" : "offline",
        email: snapshot.email,
        members: snapshot.members,
        message: online ? message : null,
        lastSyncedAt,
      });
      if (online) {
        failures += 1;
        scheduleRetry();
      } else if (failures > 0) {
        scheduleRetry();
      } else {
        scheduleAfter(OUTBOX_WATCH_MS);
      }
      return;
    }
    failures = 0;
    clearRetry();
    await stopRealtime();
    publish({ phase: "signed-out", email: null, members: [], message: null, lastSyncedAt, deferred: 0 });
    return;
  }
  const email = session.user.email ?? null;
  if (!(await isOnline())) {
    publish({ phase: "offline", email, members: snapshot.members, message: null, lastSyncedAt });
    if (failures > 0) scheduleRetry();
    return;
  }
  publish({ phase: "syncing", email, members: snapshot.members, message: null, lastSyncedAt });
  try {
    const householdId = await ensureHousehold(repository, session.user.id, email);
    await pullHousehold(repository, householdId);
    await pushOutbox(repository, householdId, session.user.id);
    const members = await loadMembers(householdId);
    ensureRealtime(householdId);
    const syncedAt = new Date().toISOString();
    await repository.setSetting("lastSyncedAt", syncedAt);
    failures = 0;
    clearRetry();
    const postponed = (await repository.listOutbox()).filter((item) => item.attempts > 0 || item.nextAttemptAt);
    if (postponed.length > 0) {
      scheduleAfter(deferredFlushDelayMs(Date.now(), postponed.map((item) => item.nextAttemptAt)));
    }
    publish({
      phase: "idle",
      email,
      members,
      message: null,
      lastSyncedAt: syncedAt,
      deferred: postponed.length,
    });
    await hooks?.reload();
  } catch (caught) {
    if (!retriedJwt && isJwtError(caught)) {
      const refreshed = await getSupabase().auth.refreshSession();
      if (!refreshed.error) return cycle(true);
      if (isRetryableAuthError(refreshed.error)) {
        failures += 1;
        publish({
          phase: "error",
          email: snapshot.email,
          members: snapshot.members,
          message: refreshed.error.message,
          lastSyncedAt,
        });
        scheduleRetry();
        return;
      }
    }
    failures += 1;
    const message = caught instanceof Error ? caught.message : "Sync failed";
    publish({
      phase: "error",
      email,
      members: snapshot.members,
      message,
      lastSyncedAt,
    });
    scheduleRetry();
  }
}

function clearRetry(): void {
  if (!retryTimer) return;
  clearTimeout(retryTimer);
  retryTimer = null;
}

function scheduleRetry(): void {
  scheduleAfter(planRetry(failures).delayMs);
}

function scheduleAfter(delayMs: number): void {
  clearRetry();
  retryTimer = setTimeout(() => {
    retryTimer = null;
    requestSync();
  }, delayMs);
}

async function ensureHousehold(repository: Repository, userId: string, email: string | null): Promise<string> {
  const pending = ((await repository.getSetting("pendingInviteCode")) ?? "").trim().toUpperCase();
  if (pending) {
    await requireSignedIn();
    const { data, error } = await getSupabase().rpc("accept_invite", {
      invite_code: pending,
      display_name: displayName(email),
    });
    if (error) {
      if (error.message.toLowerCase().includes("invite")) {
        await repository.setSetting("pendingInviteCode", "");
      }
      throw error;
    }
    const householdId = String(data);
    await repository.setSetting("pendingInviteCode", "");
    await repository.setSetting("householdId", householdId);
    await dropForeignOutbox(repository, householdId);
    return householdId;
  }

  const memberships = await listMemberships(userId);
  if (memberships.length > 0) {
    const localId = await repository.getHouseholdId();
    // Stay on a household this account already belongs to, including one just joined.
    // Do not fall back to the earliest membership, and do not reassign local rows.
    if (memberships.some((member) => member.household_id === localId)) return localId;
    const householdId = memberships[0].household_id;
    const householdChanged = localId !== householdId;
    const remoteBabies = householdChanged ? await countBabies(householdId) : 0;
    const localBaby = householdChanged ? await repository.getBaby() : null;
    const plan = initialUpload({
      joinedExisting: true,
      householdChanged,
      remoteBabies,
      hasLocalBaby: Boolean(localBaby),
    });
    if (plan === "upload") {
      await repository.reassignHousehold(localId, householdId);
      await enqueueHousehold(repository, householdId);
    } else if (plan === "adopt-remote") {
      await repository.setSetting("householdId", householdId);
      await dropForeignOutbox(repository, householdId);
    }
    return householdId;
  }

  const localId = await repository.getHouseholdId();
  const localBaby = await repository.getBaby();
  await requireSignedIn();
  const { data, error } = await getSupabase().rpc("create_household", {
    household_name: localBaby?.name || "Family",
    display_name: displayName(email),
  });
  if (error) throw error;
  const householdId = String(data);
  await repository.reassignHousehold(localId, householdId);
  await enqueueHousehold(repository, householdId);
  return householdId;
}

async function listMemberships(userId: string): Promise<Membership[]> {
  const { data, error } = await getSupabase()
    .from("household_members")
    .select("household_id, role, display_name")
    .eq("user_id", userId)
    .order("joined_at", { ascending: true });
  if (error) throw error;
  return (data ?? []) as Membership[];
}

async function countBabies(householdId: string): Promise<number> {
  const { count, error } = await getSupabase()
    .from("babies")
    .select("id", { count: "exact", head: true })
    .eq("household_id", householdId);
  if (error) throw error;
  return count ?? 0;
}

async function enqueueHousehold(repository: Repository, householdId: string): Promise<void> {
  const rows = await repository.listAllRows();
  for (const baby of rows.babies) {
    if (baby.householdId === householdId) await repository.enqueueRow("baby", baby.id);
  }
  for (const feed of rows.feeds) {
    if (feed.householdId === householdId) await repository.enqueueRow("feed", feed.id);
  }
  for (const weight of rows.weights) {
    if (weight.householdId === householdId) await repository.enqueueRow("weight", weight.id);
  }
  for (const diaper of rows.diapers) {
    if (diaper.householdId === householdId) await repository.enqueueRow("diaper", diaper.id);
  }
  for (const vaccine of rows.vaccines) {
    if (vaccine.householdId === householdId) await repository.enqueueRow("vaccine", vaccine.id);
  }
  for (const todo of rows.todos) {
    if (todo.householdId === householdId) await repository.enqueueRow("todo", todo.id);
  }
  for (const sleep of rows.sleeps) {
    if (sleep.householdId === householdId) await repository.enqueueRow("sleep", sleep.id);
  }
  for (const height of rows.heights) {
    if (height.householdId === householdId) await repository.enqueueRow("height", height.id);
  }
}

async function dropForeignOutbox(repository: Repository, householdId: string): Promise<void> {
  const items = await repository.listOutbox();
  for (const item of items) {
    const row = await loadRow(repository, item.entity, item.entityId);
    if (!row || row.householdId !== householdId) await repository.removeOutbox(item.entity, item.entityId);
  }
}

async function pullHousehold(repository: Repository, householdId: string): Promise<void> {
  // One cursor per household. A global cursor skips an older joined log, so the
  // phone thinks that household has no baby and opens onboarding.
  const cursorKey = `syncCursor:${householdId}`;
  const cursor = (await repository.getSetting(cursorKey)) || EPOCH;
  const [babies, feeds, weights, diapers, vaccines, todos] = await Promise.all([
    selectChanged("babies", householdId, cursor),
    selectChanged("feeds", householdId, cursor),
    selectChanged("weights", householdId, cursor),
    selectChanged("diapers", householdId, cursor),
    selectChanged("vaccine_records", householdId, cursor),
    selectChanged("todos", householdId, cursor),
  ]);
  const pending = await repository.listOutbox();
  const pendingIds = (entity: SyncEntity) =>
    new Set(pending.filter((item) => item.entity === entity).map((item) => item.entityId));
  const remoteBabies = (babies as RemoteBaby[]).map(toBaby);
  const remoteFeeds = (feeds as RemoteFeed[]).map(toFeed);
  const remoteWeights = (weights as RemoteWeight[]).map(toWeight);
  const remoteDiapers = (diapers as RemoteDiaper[]).map(toDiaper);
  const remoteVaccines = (vaccines as RemoteVaccine[]).map(toVaccine);
  const remoteTodos = (todos as RemoteTodo[]).map(toTodo);
  await applyPull(repository, "baby", remoteBabies, pendingIds("baby"), (id) => repository.getBabyById(id), (row) =>
    repository.saveBaby(row, { enqueue: false }),
  );
  await applyPull(repository, "feed", remoteFeeds, pendingIds("feed"), (id) => repository.getFeedById(id), (row) =>
    repository.saveFeed(row, { enqueue: false }),
  );
  await applyPull(repository, "weight", remoteWeights, pendingIds("weight"), (id) => repository.getWeightById(id), (row) =>
    repository.saveWeight(row, { enqueue: false }),
  );
  await applyPull(repository, "diaper", remoteDiapers, pendingIds("diaper"), (id) => repository.getDiaperById(id), (row) =>
    repository.saveDiaper(row, { enqueue: false }),
  );
  await applyPull(repository, "vaccine", remoteVaccines, pendingIds("vaccine"), (id) => repository.getVaccineById(id), (row) =>
    repository.saveVaccine(row, { enqueue: false }),
  );
  await applyPull(repository, "todo", remoteTodos, pendingIds("todo"), (id) => repository.getTodoById(id), (row) =>
    repository.saveTodo(row, { enqueue: false }),
  );
  const remoteSleeps = await pullSleeps(repository, householdId, cursor, pendingIds("sleep"));
  const remoteHeights = await pullHeights(repository, householdId, cursor, pendingIds("height"));
  const stamped: Stamp[] = [
    ...remoteBabies,
    ...remoteFeeds,
    ...remoteWeights,
    ...remoteDiapers,
    ...remoteVaccines,
    ...remoteTodos,
    ...remoteSleeps,
    ...remoteHeights,
  ];
  await repository.setSetting(cursorKey, nextCursor(cursor, stamped));
}

type ChangedRow = { id: string; updated_at: string };

async function pullSleeps(
  repository: Repository,
  householdId: string,
  cursor: string,
  pending: ReadonlySet<string>,
): Promise<Sleep[]> {
  try {
    const rows = await selectChanged("sleeps", householdId, cursor);
    const remote = (rows as RemoteSleep[]).map(toSleep);
    await applyPull(repository, "sleep", remote, pending, (id) => repository.getSleepById(id), (row) =>
      repository.saveSleep(row, { enqueue: false }),
    );
    return remote;
  } catch (error) {
    if (isMissingRelation(error)) return [];
    throw error;
  }
}

async function pullHeights(
  repository: Repository,
  householdId: string,
  cursor: string,
  pending: ReadonlySet<string>,
): Promise<HeightEntry[]> {
  try {
    const rows = await selectChanged("heights", householdId, cursor);
    const remote = (rows as RemoteHeight[]).map(toHeight);
    await applyPull(repository, "height", remote, pending, (id) => repository.getHeightById(id), (row) =>
      repository.saveHeight(row, { enqueue: false }),
    );
    return remote;
  } catch (error) {
    if (isMissingRelation(error)) return [];
    throw error;
  }
}

function isMissingRelation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const row = error as { code?: unknown; message?: unknown };
  const code = typeof row.code === "string" ? row.code : "";
  const message = typeof row.message === "string" ? row.message.toLowerCase() : "";
  return code === "PGRST205" || code === "42P01" || message.includes("schema cache") || message.includes("does not exist");
}

async function selectChanged(
  table: "babies" | "feeds" | "weights" | "diapers" | "vaccine_records" | "todos" | "sleeps" | "heights",
  householdId: string,
  since: string,
): Promise<ChangedRow[]> {
  const collected: ChangedRow[] = [];
  const seen = new Set<string>();
  let cursor: SyncCursor = { updatedAt: since, id: "" };
  let boundaryRaw: string | null = null;
  let guard = 0;
  while (guard < 100) {
    guard += 1;
    const page = await selectPage(table, householdId, cursor, boundaryRaw);
    if (page.length === 0) break;
    let added = 0;
    for (const row of page) {
      if (seen.has(row.id)) continue;
      seen.add(row.id);
      collected.push(row);
      added += 1;
    }
    const stamps = page.map((row) => ({ id: row.id, updatedAt: asIso(row.updated_at) }));
    const step = advanceCursor(cursor, stamps, SYNC_PAGE_SIZE);
    if (step.done || added === 0) break;
    const ordered = [...page].sort((left, right) =>
      compareStamp({ id: left.id, updatedAt: asIso(left.updated_at) }, { id: right.id, updatedAt: asIso(right.updated_at) }),
    );
    const last = ordered[ordered.length - 1];
    if (!last) break;
    cursor = step.cursor;
    boundaryRaw = last.updated_at;
  }
  return collected;
}

async function selectPage(
  table: "babies" | "feeds" | "weights" | "diapers" | "vaccine_records" | "todos" | "sleeps" | "heights",
  householdId: string,
  cursor: SyncCursor,
  boundaryRaw: string | null,
): Promise<ChangedRow[]> {
  const supabase = getSupabase();
  if (!cursor.id || !boundaryRaw) {
    const { data, error } = await supabase
      .from(table)
      .select("*")
      .eq("household_id", householdId)
      .gte("updated_at", cursor.updatedAt)
      .order("updated_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(SYNC_PAGE_SIZE);
    if (error) throw error;
    return (data ?? []) as ChangedRow[];
  }
  const [same, later] = await Promise.all([
    supabase
      .from(table)
      .select("*")
      .eq("household_id", householdId)
      .eq("updated_at", boundaryRaw)
      .gt("id", cursor.id)
      .order("id", { ascending: true })
      .limit(SYNC_PAGE_SIZE),
    supabase
      .from(table)
      .select("*")
      .eq("household_id", householdId)
      .gt("updated_at", boundaryRaw)
      .order("updated_at", { ascending: true })
      .order("id", { ascending: true })
      .limit(SYNC_PAGE_SIZE),
  ]);
  if (same.error) throw same.error;
  if (later.error) throw later.error;
  const merged = new Map<string, ChangedRow>();
  for (const row of [...(same.data ?? []), ...(later.data ?? [])] as ChangedRow[]) merged.set(row.id, row);
  return [...merged.values()]
    .sort((left, right) =>
      compareStamp({ id: left.id, updatedAt: asIso(left.updated_at) }, { id: right.id, updatedAt: asIso(right.updated_at) }),
    )
    .slice(0, SYNC_PAGE_SIZE);
}

async function applyPull<T extends Stamp & { householdId: string }>(
  repository: Repository,
  entity: SyncEntity,
  remoteRows: T[],
  pendingIds: ReadonlySet<string>,
  load: (id: string) => Promise<T | null>,
  save: (row: T) => Promise<void>,
): Promise<void> {
  const local: T[] = [];
  for (const remote of remoteRows) {
    const row = await load(remote.id);
    if (row) local.push(row);
  }
  for (const change of planPull(local, remoteRows, pendingIds)) {
    if ("row" in change) {
      await save(change.row);
      await repository.removeOutbox(entity, change.row.id);
    } else if (change.decision === "keep-local") {
      if (!pendingIds.has(change.id)) await repository.enqueueRow(entity, change.id);
    } else {
      await repository.removeOutbox(entity, change.id);
    }
  }
}

async function pushOutbox(repository: Repository, householdId: string, userId: string): Promise<void> {
  const nowIso = new Date().toISOString();
  const { due } = partitionOutbox(await repository.listOutbox(), nowIso);
  const items = due.sort((left, right) => {
    const baby = (entity: string) => (entity === "baby" ? 0 : 1);
    const byBaby = baby(left.entity) - baby(right.entity);
    if (byBaby !== 0) return byBaby;
    return left.seq - right.seq;
  });
  for (const item of items) {
    const row = await loadRow(repository, item.entity, item.entityId);
    if (!row || row.householdId !== householdId) {
      await repository.removeOutbox(item.entity, item.entityId);
      continue;
    }
    const sentUpdatedAt = row.updatedAt;
    let saved: { updated_at: string; created_by: string };
    try {
      saved = await pushRow(item.entity, row, userId);
    } catch (caught) {
      if ((item.entity === "sleep" || item.entity === "height") && isMissingRelation(caught)) {
        const postponed = postponeOutbox(item, nowIso);
        await repository.scheduleOutboxRetry(item.entity, item.entityId, postponed.attempts, postponed.nextAttemptAt ?? nowIso);
        continue;
      }
      if (failureDisposition(caught) === "pause-queue") throw caught;
      const postponed = postponeOutbox(item, nowIso);
      await repository.scheduleOutboxRetry(item.entity, item.entityId, postponed.attempts, postponed.nextAttemptAt ?? nowIso);
      continue;
    }
    const fresh = await loadRow(repository, item.entity, item.entityId);
    if (!fresh) {
      await repository.removeOutbox(item.entity, item.entityId);
      continue;
    }
    if (pushDisposition({ sentUpdatedAt, localUpdatedAt: fresh.updatedAt }) !== "clear") continue;
    const stamped = { ...fresh, updatedAt: asIso(saved.updated_at), createdBy: saved.created_by };
    if (item.entity === "baby") await repository.saveBaby(stamped as Baby, { enqueue: false });
    if (item.entity === "feed") await repository.saveFeed(stamped as Feed, { enqueue: false });
    if (item.entity === "weight") await repository.saveWeight(stamped as WeightEntry, { enqueue: false });
    if (item.entity === "diaper") await repository.saveDiaper(stamped as Diaper, { enqueue: false });
    if (item.entity === "vaccine") await repository.saveVaccine(stamped as VaccineRecord, { enqueue: false });
    if (item.entity === "todo") await repository.saveTodo(stamped as Todo, { enqueue: false });
    if (item.entity === "sleep") await repository.saveSleep(stamped as Sleep, { enqueue: false });
    if (item.entity === "height") await repository.saveHeight(stamped as HeightEntry, { enqueue: false });
    await repository.removeOutbox(item.entity, item.entityId);
  }
}

async function pushRow(
  entity: SyncEntity,
  row: Baby | Feed | WeightEntry | Diaper | VaccineRecord | Todo | Sleep | HeightEntry,
  userId: string,
): Promise<{ updated_at: string; created_by: string }> {
  if (entity === "baby") return writeRow("babies", row as Baby, babyInsert(row as Baby, userId), babyUpdate(row as Baby));
  if (entity === "feed") return writeRow("feeds", row as Feed, feedInsert(row as Feed, userId), feedUpdate(row as Feed));
  if (entity === "weight") return writeRow("weights", row as WeightEntry, weightInsert(row as WeightEntry, userId), weightUpdate(row as WeightEntry));
  if (entity === "diaper") return writeRow("diapers", row as Diaper, diaperInsert(row as Diaper, userId), diaperUpdate(row as Diaper));
  if (entity === "vaccine") {
    return writeRow("vaccine_records", row as VaccineRecord, vaccineInsert(row as VaccineRecord, userId), vaccineUpdate(row as VaccineRecord));
  }
  if (entity === "sleep") return writeRow("sleeps", row as Sleep, sleepInsert(row as Sleep, userId), sleepUpdate(row as Sleep));
  if (entity === "height") {
    return writeRow("heights", row as HeightEntry, heightInsert(row as HeightEntry, userId), heightUpdate(row as HeightEntry));
  }
  return writeRow("todos", row as Todo, todoInsert(row as Todo, userId), todoUpdate(row as Todo));
}

async function writeRow(
  table: "babies" | "feeds" | "weights" | "diapers" | "vaccine_records" | "todos" | "sleeps" | "heights",
  row: { id: string; createdBy?: string | null },
  insertRow: Record<string, unknown>,
  updateRow: Record<string, unknown>,
): Promise<{ updated_at: string; created_by: string }> {
  const supabase = getSupabase();
  const update = async () => {
    const { data, error } = await supabase
      .from(table)
      .update(updateRow)
      .eq("id", row.id)
      .select("updated_at, created_by")
      .maybeSingle();
    if (error) throw error;
    return data as { updated_at: string; created_by: string } | null;
  };
  let phase: WritePhase = row.createdBy ? "prefer-update" : "insert";
  let saved: { updated_at: string; created_by: string } | null = null;
  let insertError: { code?: string; message?: string } | null = null;
  if (phase === "prefer-update") {
    saved = await update();
    phase = advanceWrite(phase, saved ? "updated" : "missed");
  }
  if (phase === "insert") {
    const inserted = await supabase.from(table).insert(insertRow).select("updated_at, created_by").maybeSingle();
    if (inserted.error) {
      insertError = inserted.error;
      phase = advanceWrite(phase, inserted.error.code === "23505" ? "unique" : "error");
    } else {
      saved = (inserted.data as { updated_at: string; created_by: string } | null) ?? null;
      phase = advanceWrite(phase, saved ? "inserted" : "error");
    }
  }
  if (phase === "conflict-update") {
    saved = await update();
    phase = advanceWrite(phase, saved ? "updated" : "missed");
  }
  if (phase === "done" && saved) return saved;
  if (insertError) throw insertError;
  throw new Error("Sync did not return the saved row.");
}

async function loadMembers(householdId: string): Promise<HouseholdMember[]> {
  const { data, error } = await getSupabase()
    .from("household_members")
    .select("user_id, role, display_name")
    .eq("household_id", householdId)
    .order("joined_at", { ascending: true });
  if (error) throw error;
  return ((data ?? []) as { user_id: string; role: string; display_name: string }[]).map((row) => ({
    userId: row.user_id,
    role: row.role === "owner" ? "owner" : "caregiver",
    displayName: row.display_name,
  }));
}

function ensureRealtime(householdId: string): void {
  if (channel && channelHousehold === householdId) return;
  channelHousehold = householdId;
  resubscribeRealtime();
}

function resubscribeRealtime(): void {
  if (!channelHousehold) return;
  const householdId = channelHousehold;
  subscribeChain = subscribeChain
    .then(() => subscribeHousehold(householdId))
    .catch(() => undefined);
}

async function subscribeHousehold(householdId: string): Promise<void> {
  const token = ++generation;
  if (channel) {
    const current = channel;
    channel = null;
    await getSupabase().removeChannel(current);
  }
  if (token !== generation) return;
  const next = getSupabase().channel(`household:${householdId}:${token}`);
  for (const table of REALTIME_TABLES) {
    next.on(
      "postgres_changes",
      { event: "*", schema: "public", table, filter: `household_id=eq.${householdId}` },
      () => scheduleRealtime(),
    );
  }
  if (token !== generation) return;
  channel = next.subscribe();
  channelHousehold = householdId;
  if (sleepChannel) {
    const previous = sleepChannel;
    sleepChannel = null;
    await getSupabase().removeChannel(previous);
  }
  if (token !== generation) return;
  const sleep = getSupabase().channel(`household-sleep:${householdId}:${token}`);
  sleep.on(
    "postgres_changes",
    { event: "*", schema: "public", table: "sleeps", filter: `household_id=eq.${householdId}` },
    () => scheduleRealtime(),
  );
  sleepChannel = sleep;
  sleep.subscribe((status) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      if (sleepChannel === sleep) sleepChannel = null;
      void getSupabase().removeChannel(sleep);
    }
  });
  if (heightChannel) {
    const previous = heightChannel;
    heightChannel = null;
    await getSupabase().removeChannel(previous);
  }
  if (token !== generation) return;
  const height = getSupabase().channel(`household-height:${householdId}:${token}`);
  height.on(
    "postgres_changes",
    { event: "*", schema: "public", table: "heights", filter: `household_id=eq.${householdId}` },
    () => scheduleRealtime(),
  );
  heightChannel = height;
  height.subscribe((status) => {
    if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
      if (heightChannel === height) heightChannel = null;
      void getSupabase().removeChannel(height);
    }
  });
}

function scheduleRealtime(): void {
  if (realtimeTimer) clearTimeout(realtimeTimer);
  realtimeTimer = setTimeout(() => {
    realtimeTimer = null;
    requestSync();
  }, SYNC_BURST_MS);
}

async function stopRealtime(): Promise<void> {
  generation += 1;
  channelHousehold = null;
  const current = channel;
  const sleep = sleepChannel;
  const height = heightChannel;
  channel = null;
  sleepChannel = null;
  heightChannel = null;
  if (current) await getSupabase().removeChannel(current);
  if (sleep) await getSupabase().removeChannel(sleep);
  if (height) await getSupabase().removeChannel(height);
}

async function loadRow(
  repository: Repository,
  entity: SyncEntity,
  id: string,
): Promise<(Baby | Feed | WeightEntry | Diaper | VaccineRecord | Todo | Sleep | HeightEntry) | null> {
  if (entity === "baby") return repository.getBabyById(id);
  if (entity === "feed") return repository.getFeedById(id);
  if (entity === "weight") return repository.getWeightById(id);
  if (entity === "diaper") return repository.getDiaperById(id);
  if (entity === "vaccine") return repository.getVaccineById(id);
  if (entity === "sleep") return repository.getSleepById(id);
  if (entity === "height") return repository.getHeightById(id);
  return repository.getTodoById(id);
}

async function requireSignedIn(): Promise<void> {
  const session = (await getSupabase().auth.getSession()).data.session;
  if (!session?.user) throw new Error("signed-out");
}

function displayName(email: string | null): string {
  const local = email?.split("@")[0]?.trim() ?? "";
  return local.length > 0 ? local.slice(0, 40) : "Parent";
}

function normalizeCode(code: string): string | null {
  const normalized = code.trim().toUpperCase();
  return /^[A-Z0-9]{6}$/.test(normalized) ? normalized : null;
}

async function isOnline(): Promise<boolean> {
  const state = await NetInfo.fetch();
  if (state.isConnected === false) return false;
  if (state.isInternetReachable === false) return false;
  return true;
}

function asIso(value: string | null): string {
  if (!value) return EPOCH;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString();
}

function asIsoOrNull(value: string | null): string | null {
  if (!value) return null;
  return asIso(value);
}

function dateKey(value: string): string {
  return value.slice(0, 10);
}

function clock(value: string | null): string | null {
  if (!value) return null;
  return value.slice(0, 5);
}

type RemoteBaby = {
  id: string;
  household_id: string;
  name: string;
  sex: Sex;
  birth_date: string;
  birth_time: string | null;
  birth_weight_g: number;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type RemoteFeed = {
  id: string;
  household_id: string;
  baby_id: string;
  kind: FeedKind;
  started_at: string;
  ended_at: string | null;
  segments: unknown;
  bottle_ml: number | null;
  bottle_contents: BottleContents | null;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type RemoteWeight = {
  id: string;
  household_id: string;
  baby_id: string;
  measured_on: string;
  weight_g: number;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toBaby(row: RemoteBaby): Baby {
  return {
    id: row.id,
    householdId: row.household_id,
    name: row.name,
    sex: row.sex,
    birthDate: dateKey(row.birth_date),
    birthTime: clock(row.birth_time),
    birthWeightG: row.birth_weight_g,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

function toFeed(row: RemoteFeed): Feed {
  const breast = row.kind === "breast";
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    kind: row.kind,
    startedAt: asIso(row.started_at),
    endedAt: asIsoOrNull(row.ended_at),
    segments: segmentsFrom(row.segments),
    bottleMl: breast ? null : row.bottle_ml,
    bottleContents: breast ? null : row.bottle_contents,
    note: row.note,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

type RemoteVaccine = {
  id: string;
  household_id: string;
  baby_id: string;
  code: string;
  done_on: string;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

type RemoteTodo = {
  id: string;
  household_id: string;
  baby_id: string;
  title: string;
  due_on: string | null;
  done_on: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toVaccine(row: RemoteVaccine): VaccineRecord {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    code: row.code,
    doneOn: dateKey(row.done_on),
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

function toTodo(row: RemoteTodo): Todo {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    title: row.title,
    dueOn: row.due_on ? dateKey(row.due_on) : null,
    doneOn: row.done_on ? dateKey(row.done_on) : null,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

type RemoteDiaper = {
  id: string;
  household_id: string;
  baby_id: string;
  kind: DiaperKind;
  at: string;
  poop_color: PoopColor | null;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toDiaper(row: RemoteDiaper): Diaper {
  const pee = row.kind === "pee";
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    kind: row.kind,
    at: asIso(row.at),
    poopColor: pee ? null : row.poop_color,
    note: row.note,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

function diaperUpdate(row: Diaper): Record<string, unknown> {
  return {
    kind: row.kind,
    at: row.at,
    poop_color: row.kind === "pee" ? null : row.poopColor,
    note: row.note,
    deleted_at: row.deletedAt,
  };
}

type RemoteSleep = {
  id: string;
  household_id: string;
  baby_id: string;
  started_at: string;
  ended_at: string | null;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toSleep(row: RemoteSleep): Sleep {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    startedAt: asIso(row.started_at),
    endedAt: asIsoOrNull(row.ended_at),
    note: row.note,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

function sleepUpdate(row: Sleep): Record<string, unknown> {
  return { started_at: row.startedAt, ended_at: row.endedAt, note: row.note, deleted_at: row.deletedAt };
}

function sleepInsert(row: Sleep, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...sleepUpdate(row),
  };
}

function diaperInsert(row: Diaper, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...diaperUpdate(row),
  };
}

function vaccineUpdate(row: VaccineRecord): Record<string, unknown> {
  return { code: row.code, done_on: row.doneOn, deleted_at: row.deletedAt };
}

function vaccineInsert(row: VaccineRecord, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...vaccineUpdate(row),
  };
}

function todoUpdate(row: Todo): Record<string, unknown> {
  return { title: row.title, due_on: row.dueOn, done_on: row.doneOn, deleted_at: row.deletedAt };
}

function todoInsert(row: Todo, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...todoUpdate(row),
  };
}

function toWeight(row: RemoteWeight): WeightEntry {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    measuredOn: dateKey(row.measured_on),
    weightG: row.weight_g,
    note: row.note,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

function babyUpdate(row: Baby): Record<string, unknown> {
  return {
    name: row.name,
    sex: row.sex,
    birth_date: row.birthDate,
    birth_time: row.birthTime,
    birth_weight_g: row.birthWeightG,
    deleted_at: row.deletedAt,
  };
}

function babyInsert(row: Baby, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    created_by: userId,
    created_at: row.createdAt,
    ...babyUpdate(row),
  };
}

function feedUpdate(row: Feed): Record<string, unknown> {
  const breast = row.kind === "breast";
  return {
    kind: row.kind,
    started_at: row.startedAt,
    ended_at: row.endedAt,
    segments: row.segments,
    bottle_ml: breast ? null : row.bottleMl,
    bottle_contents: breast ? null : row.bottleContents,
    note: row.note,
    deleted_at: row.deletedAt,
  };
}

function feedInsert(row: Feed, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...feedUpdate(row),
  };
}

function weightUpdate(row: WeightEntry): Record<string, unknown> {
  return {
    measured_on: row.measuredOn,
    weight_g: row.weightG,
    note: row.note,
    deleted_at: row.deletedAt,
  };
}

type RemoteHeight = {
  id: string;
  household_id: string;
  baby_id: string;
  measured_at: string;
  height_cm: number;
  note: string | null;
  created_by: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
};

function toHeight(row: RemoteHeight): HeightEntry {
  return {
    id: row.id,
    householdId: row.household_id,
    babyId: row.baby_id,
    measuredOn: dateKey(row.measured_at),
    heightCm: row.height_cm,
    note: row.note,
    createdBy: row.created_by,
    createdAt: asIso(row.created_at),
    updatedAt: asIso(row.updated_at),
    deletedAt: asIsoOrNull(row.deleted_at),
  };
}

function heightUpdate(row: HeightEntry): Record<string, unknown> {
  return {
    measured_at: row.measuredOn,
    height_cm: row.heightCm,
    note: row.note,
    deleted_at: row.deletedAt,
  };
}

function heightInsert(row: HeightEntry, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...heightUpdate(row),
  };
}

function weightInsert(row: WeightEntry, userId: string): Record<string, unknown> {
  return {
    id: row.id,
    household_id: row.householdId,
    baby_id: row.babyId,
    created_by: userId,
    created_at: row.createdAt,
    ...weightUpdate(row),
  };
}

function segmentsFrom(value: unknown): Segment[] {
  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(parsed)) return [];
  const segments: Segment[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const row = item as Record<string, unknown>;
    if (row.side !== "left" && row.side !== "right") continue;
    if (typeof row.startedAt !== "string") continue;
    segments.push({
      side: row.side,
      startedAt: row.startedAt,
      endedAt: typeof row.endedAt === "string" ? row.endedAt : null,
    });
  }
  return segments;
}
