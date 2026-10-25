export type SyncEntity = "baby" | "feed" | "weight" | "diaper" | "vaccine" | "todo";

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

export function planPull<T extends Stamp>(localRows: readonly T[], remoteRows: readonly T[]): PullChange<T>[] {
  const localById = new Map(localRows.map((row) => [row.id, row]));
  return remoteRows.map((remote) => {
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
