export type SyncEntity = "baby" | "feed" | "weight" | "diaper" | "vaccine" | "todo" | "sleep" | "height";

export type Stamp = {
  id: string;
  updatedAt: string;
  deletedAt?: string | null;
};

export type OutboxKey = {
  entity: SyncEntity;
  entityId: string;
};

export type MergeDecision = "insert" | "apply-remote" | "keep-local" | "same";

/** ISO timestamps from `Date.toISOString` compare in chronological order. */
export function compareUpdatedAt(left: string, right: string): number {
  if (left === right) return 0;
  return left > right ? 1 : -1;
}

/**
 * Last write wins on `updatedAt`.
 * A missing local row is inserted, including a row that is already soft-deleted.
 * Nothing here invents a timestamp.
 */
export function decideMerge(local: Stamp | null, remote: Stamp): MergeDecision {
  if (!local) return "insert";
  const order = compareUpdatedAt(remote.updatedAt, local.updatedAt);
  if (order > 0) return "apply-remote";
  if (order < 0) return "keep-local";
  return "same";
}

export type PullChange<T extends Stamp> =
  | { decision: "insert" | "apply-remote"; row: T }
  | { decision: "keep-local" | "same"; id: string };

/**
 * A pending outbox id is kept even when the remote `updated_at` is newer.
 * Local edits are stamped with the phone clock and only receive the server
 * clock when they are pushed, so a pull must not drop an unsent edit.
 */
export function planPull<T extends Stamp>(
  localRows: readonly T[],
  remoteRows: readonly T[],
  pendingIds?: ReadonlySet<string>,
): PullChange<T>[] {
  const localById = new Map(localRows.map((row) => [row.id, row]));
  const pending = pendingIds ?? new Set<string>();
  return remoteRows.map((remote) => {
    if (pending.has(remote.id)) return { decision: "keep-local", id: remote.id };
    const decision = decideMerge(localById.get(remote.id) ?? null, remote);
    if (decision === "insert" || decision === "apply-remote") return { decision, row: remote };
    return { decision, id: remote.id };
  });
}

/** One pending push per row. A later local edit does not add a second entry. */
export function enqueueOutbox(outbox: readonly OutboxKey[], item: OutboxKey): OutboxKey[] {
  if (outbox.some((row) => row.entity === item.entity && row.entityId === item.entityId)) return [...outbox];
  return [...outbox, item];
}

export function clearOutboxItem(outbox: readonly OutboxKey[], item: OutboxKey): OutboxKey[] {
  return outbox.filter((row) => row.entity !== item.entity || row.entityId !== item.entityId);
}

/**
 * The server replaces `updated_at` with its own clock.
 * Clear the outbox only when the phone row is still the one we sent.
 * A newer local edit stays queued.
 */
export function pushDisposition(input: { sentUpdatedAt: string; localUpdatedAt: string }): "clear" | "retry" {
  return input.localUpdatedAt === input.sentUpdatedAt ? "clear" : "retry";
}

/** First sign-in uploads every local row, including soft-deleted ones. */
export function rowsForUpload<T extends { id: string }>(rows: readonly T[]): T[] {
  return [...rows];
}

export function nextCursor(previous: string, remoteRows: readonly Stamp[]): string {
  return remoteRows.reduce((cursor, row) => (compareUpdatedAt(row.updatedAt, cursor) > 0 ? row.updatedAt : cursor), previous);
}

/** PostgREST's default page is 1000 rows. Pulls page explicitly so a full page cannot hide the rest. */
export const SYNC_PAGE_SIZE = 1000;

export type SyncCursor = {
  updatedAt: string;
  /** Empty id means the next pull overlaps every row that shares `updatedAt`. */
  id: string;
};

export function compareStamp(left: Stamp, right: Stamp): number {
  const order = compareUpdatedAt(left.updatedAt, right.updatedAt);
  if (order !== 0) return order;
  if (left.id === right.id) return 0;
  return left.id > right.id ? 1 : -1;
}

/**
 * `id` empty: every row at or after the timestamp (overlap window, `>=`).
 * `id` set: rows after that timestamp, or the same timestamp with a greater id.
 */
export function rowInPull(row: Stamp, cursor: SyncCursor): boolean {
  const order = compareUpdatedAt(row.updatedAt, cursor.updatedAt);
  if (order > 0) return true;
  if (order < 0) return false;
  if (!cursor.id) return true;
  return row.id > cursor.id;
}

/** A short page finishes the pull and stores the max timestamp with an empty id so ties are read again. */
export function advanceCursor(
  cursor: SyncCursor,
  page: readonly Stamp[],
  pageSize: number,
): { cursor: SyncCursor; done: boolean } {
  if (page.length === 0) return { cursor, done: true };
  const ordered = [...page].sort(compareStamp);
  const last = ordered[ordered.length - 1];
  if (!last || ordered.length < pageSize) {
    const at = last && compareUpdatedAt(last.updatedAt, cursor.updatedAt) > 0 ? last.updatedAt : cursor.updatedAt;
    return { cursor: { updatedAt: at, id: "" }, done: true };
  }
  return { cursor: { updatedAt: last.updatedAt, id: last.id }, done: false };
}

/** Page by `(updated_at, id)` and then overlap the final timestamp. */
export function pullSince(
  rows: readonly Stamp[],
  start: SyncCursor,
  pageSize: number,
): { rows: Stamp[]; cursor: SyncCursor } {
  const seen = new Map<string, Stamp>();
  let cursor = start;
  let guard = 0;
  while (guard < rows.length + 2) {
    guard += 1;
    const page = rows.filter((row) => rowInPull(row, cursor)).sort(compareStamp).slice(0, pageSize);
    let added = 0;
    for (const row of page) {
      if (!seen.has(row.id)) added += 1;
      seen.set(row.id, row);
    }
    if (page.length === 0 || added === 0) {
      cursor = { updatedAt: cursor.updatedAt, id: "" };
      break;
    }
    const next = advanceCursor(cursor, page, pageSize);
    cursor = next.done ? { updatedAt: next.cursor.updatedAt, id: "" } : next.cursor;
    if (next.done) break;
  }
  return { rows: [...seen.values()].sort(compareStamp), cursor };
}

export type UploadPlan = "upload" | "adopt-remote" | "keep";

/**
 * The first signed-in phone uploads its log.
 * Joining a household that already has a baby adopts that baby and does not upload the pre-join log.
 */
export function initialUpload(input: {
  joinedExisting: boolean;
  householdChanged: boolean;
  remoteBabies: number;
  hasLocalBaby: boolean;
}): UploadPlan {
  if (!input.joinedExisting) return "upload";
  if (!input.householdChanged) return "keep";
  if (input.remoteBabies === 0 && input.hasLocalBaby) return "upload";
  return "adopt-remote";
}

export type WritePhase = "prefer-update" | "insert" | "conflict-update" | "done" | "fail";
export type WriteEvent = "updated" | "missed" | "inserted" | "unique" | "error";

/**
 * Replaying a push is an upsert on the same id.
 * A unique violation means the insert already landed, so the replay updates that row.
 */
export function advanceWrite(phase: WritePhase, event: WriteEvent): WritePhase {
  if (phase === "prefer-update" && event === "updated") return "done";
  if (phase === "prefer-update" && event === "missed") return "insert";
  if (phase === "insert" && event === "inserted") return "done";
  if (phase === "insert" && event === "unique") return "conflict-update";
  if (phase === "conflict-update" && event === "updated") return "done";
  return "fail";
}
