import { fromRemote, mergeRows, sameContent, toRemoteInsert, toRemoteUpdate, type SyncEntity } from "@/data/entities";
import type { LocalStore, OutboxEntry, PendingRow, ServerRow } from "@/data/localStore";
import { isRowFailure, isUniqueViolation, RowRejectedError } from "@/sync/errors";
import type { Remote, RemoteRow } from "@/sync/remote";
import { retryDelayMs } from "@/sync/retry";

/** Each retry means a partner's phone saved the same row in between. */
const MAX_CONFLICTS = 5;

/**
 * Send this household's queued rows. True when a merge changed a row on this phone.
 * A row the server refuses is postponed and the rest still go; any other failure stops here.
 */
export async function uploadOutbox(
  store: LocalStore,
  remote: Remote,
  householdId: string,
  userId: string,
  now: () => number,
): Promise<boolean> {
  let changed = false;
  for (const entry of await store.listOutbox(householdId)) {
    if (entry.nextAttemptAt && Date.parse(entry.nextAttemptAt) > now()) continue;
    try {
      if (await uploadEntry(store, remote, entry, userId)) changed = true;
    } catch (error) {
      if (!isRowFailure(error)) throw error;
      await store.postponeUpload(entry, new Date(now() + retryDelayMs(entry.attempts + 1)).toISOString());
    }
  }
  return changed;
}

async function uploadEntry(store: LocalStore, remote: Remote, entry: OutboxEntry, userId: string): Promise<boolean> {
  const { entity } = entry;
  const pending = await store.readPending(entity, entry.entityId);
  if (!pending) return false;
  const saved = await saveToServer(store, remote, entity, pending, userId);
  return store.completeUpload(entity, pending, saved);
}

/** Get the edit onto the server, merging with whatever happened there since. Returns the row it now holds. */
async function saveToServer<E extends SyncEntity>(
  store: LocalStore,
  remote: Remote,
  entity: E,
  pending: PendingRow<E>,
  userId: string,
): Promise<ServerRow<E>> {
  const { row: local } = pending;
  let { base } = pending;

  const confirmed = Boolean(local.createdBy);
  if (confirmed && pending.baseRevision !== null) {
    const saved = await remote.updateRow(entity, local.id, pending.baseRevision, toRemoteUpdate(entity, local));
    if (saved) return read(entity, saved);
  } else if (!confirmed) {
    await store.rememberFirstUpload(entity, local);
    const inserted = await insert(remote, entity, local, userId);
    if (inserted) return inserted;
    // The id is taken, so an earlier upload was saved and only its answer was lost.
    base ??= local;
  }

  for (let conflicts = 0; conflicts < MAX_CONFLICTS; conflicts += 1) {
    const found = await remote.readRow(entity, local.id);
    if (!found) {
      const inserted = await insert(remote, entity, local, userId);
      if (inserted) return inserted;
      throw new RowRejectedError("This id belongs to a row in another household");
    }
    if (found.household_id !== local.householdId) {
      throw new RowRejectedError("This row belongs to another household");
    }
    const server = read(entity, found);
    const merged = mergeRows(entity, base, local, server.row);
    if (sameContent(entity, merged, server.row)) return server;
    const saved = await remote.updateRow(entity, local.id, server.revision, toRemoteUpdate(entity, merged));
    if (saved) return read(entity, saved);
  }
  throw new Error("This row kept changing on the server");
}

/** Null when the id already exists. */
async function insert<E extends SyncEntity>(
  remote: Remote,
  entity: E,
  row: PendingRow<E>["row"],
  userId: string,
): Promise<ServerRow<E> | null> {
  try {
    return read(entity, await remote.insertRow(entity, toRemoteInsert(entity, row, userId)));
  } catch (error) {
    if (isUniqueViolation(error)) return null;
    throw error;
  }
}

function read<E extends SyncEntity>(entity: E, columns: RemoteRow): ServerRow<E> {
  return { row: fromRemote(entity, columns), revision: columns.revision };
}
