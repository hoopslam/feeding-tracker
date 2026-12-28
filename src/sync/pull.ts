import { fromRemote, SYNC_ENTITIES, type SyncEntity } from "@/data/entities";
import type { LocalStore } from "@/data/localStore";
import type { Remote } from "@/sync/remote";

/** PostgREST returns at most 1000 rows per request by default. */
const PAGE_SIZE = 500;

/**
 * Bring this phone up to the household's current revision. True when a screen would change.
 *
 * The household's revision is read before any table, and only rows up to it are fetched.
 * All of those were committed by then, so once every table has been read the cursor can move
 * there without skipping anything. A row written again meanwhile gets a higher revision:
 * it drops out of this pull and is first in line for the next one. Each table needs no cursor
 * of its own, and a pull that fails halfway simply repeats.
 */
export async function pullHousehold(store: LocalStore, remote: Remote, householdId: string): Promise<boolean> {
  const cursorKey = `syncRevision:${householdId}`;
  const cursor = Number((await store.getSetting(cursorKey)) ?? 0);
  const upTo = await remote.householdRevision(householdId);
  if (upTo <= cursor) return false;

  let changed = false;
  for (const entity of SYNC_ENTITIES) {
    if (await pullTable(store, remote, entity, householdId, cursor, upTo)) changed = true;
  }
  await store.setSetting(cursorKey, String(upTo));
  return changed;
}

async function pullTable(
  store: LocalStore,
  remote: Remote,
  entity: SyncEntity,
  householdId: string,
  cursor: number,
  upTo: number,
): Promise<boolean> {
  let changed = false;
  let after = cursor;
  for (;;) {
    const page = await remote.listRows(entity, householdId, { after, upTo, limit: PAGE_SIZE });
    const rows = page.map((columns) => ({ row: fromRemote(entity, columns), revision: columns.revision }));
    if (await store.applyRemote(entity, rows)) changed = true;
    const last = page[page.length - 1];
    if (!last || page.length < PAGE_SIZE) return changed;
    after = last.revision;
  }
}
