import type { Database, SqlValue } from "@/data/database";
import {
  ENTITIES,
  fromLocal,
  mergeRows,
  sameContent,
  SYNC_ENTITIES,
  toLocal,
  type ColumnValues,
  type EntityRows,
  type SyncEntity,
} from "@/data/entities";
import type { SessionWrite } from "@/data/repository";
import { closeOlderTimers } from "@/data/timers";
import type { Baby } from "@/domain/types";

export type OutboxEntry = {
  entity: SyncEntity;
  entityId: string;
  attempts: number;
  nextAttemptAt: string | null;
};

/** A row together with the household revision it had on the server. */
export type ServerRow<E extends SyncEntity> = { row: EntityRows[E]; revision: number };

/** A row waiting to be uploaded. */
export type PendingRow<E extends SyncEntity> = {
  row: EntityRows[E];
  /** Changes with every local edit, so an upload can tell whether it sent the latest one. */
  version: number;
  /** The synced copy this edit started from. Null for a row the server has not confirmed. */
  base: EntityRows[E] | null;
  baseRevision: number | null;
};

/**
 * Phone tables plus the outbox.
 *
 * Every write runs in one transaction with its outbox row, and writes run one at a time.
 * The lock is needed because expo-sqlite shares one connection: a write that overlapped
 * someone else's transaction would be rolled back with it.
 */
export class LocalStore {
  private tail: Promise<unknown> = Promise.resolve();
  private onLocalWrite: (() => void) | null = null;

  constructor(
    private readonly db: Database,
    private readonly createId: () => string,
  ) {}

  /** Called after an edit commits, not after rows arrive from the server. */
  setWriteListener(listener: (() => void) | null): void {
    this.onLocalWrite = listener;
  }

  private transaction<T>(work: () => Promise<T>): Promise<T> {
    const run = this.tail.then(async () => {
      let result!: T;
      await this.db.withTransactionAsync(async () => {
        result = await work();
      });
      return result;
    });
    this.tail = run.catch(() => undefined);
    return run;
  }

  async getSetting(key: string): Promise<string | null> {
    const row = await this.db.getFirstAsync<{ value: string }>("select value from settings where key = ?", key);
    return row?.value ?? null;
  }

  setSetting(key: string, value: string): Promise<void> {
    return this.transaction(() => this.writeSetting(key, value));
  }

  private async writeSetting(key: string, value: string): Promise<void> {
    await this.db.runAsync(
      "insert into settings (key, value) values (?, ?) on conflict (key) do update set value = excluded.value",
      key,
      value,
    );
  }

  /** The household the screens show. A phone that never signed in has an id of its own. */
  async getHouseholdId(): Promise<string> {
    const existing = await this.getSetting("householdId");
    if (existing) return existing;
    return this.transaction(async () => {
      const raced = await this.getSetting("householdId");
      if (raced) return raced;
      const id = this.createId();
      await this.writeSetting("householdId", id);
      return id;
    });
  }

  /** The active household's baby. */
  async getBaby(): Promise<Baby | null> {
    const columns = await this.db.getFirstAsync<ColumnValues>(
      "select * from babies where deleted_at is null and household_id = ? order by created_at asc limit 1",
      await this.getHouseholdId(),
    );
    return columns && fromLocal("baby", columns);
  }

  async read<E extends SyncEntity>(entity: E, id: string): Promise<EntityRows[E] | null> {
    const columns = await this.db.getFirstAsync<ColumnValues>(
      `select * from ${ENTITIES[entity].table} where id = ?`,
      id,
    );
    return columns && fromLocal(entity, columns);
  }

  // Edits made on this phone.

  async save<E extends SyncEntity>(entity: E, row: EntityRows[E]): Promise<void> {
    await this.transaction(() => this.writeEdit(entity, row));
    this.onLocalWrite?.();
  }

  async commitBatch(items: readonly SessionWrite[]): Promise<void> {
    if (items.length === 0) return;
    await this.transaction(async () => {
      for (const item of items) await this.writeEdit(item.kind, item.row);
    });
    this.onLocalWrite?.();
  }

  async softDelete(entity: SyncEntity, id: string, atIso: string): Promise<void> {
    await this.transaction(async () => {
      const row = await this.read(entity, id);
      if (row) await this.writeEdit(entity, { ...row, deletedAt: atIso, updatedAt: atIso });
    });
    this.onLocalWrite?.();
  }

  /** Leaves at most one timer open. True when a row changed. */
  async closeOlderTimers(babyId: string, nowIso: string): Promise<boolean> {
    const changed = await this.transaction(async () => {
      const open = async <E extends "feed" | "sleep" | "tummy">(entity: E) =>
        (
          await this.db.getAllAsync<ColumnValues>(
            `select * from ${ENTITIES[entity].table} where baby_id = ? and deleted_at is null and ended_at is null`,
            babyId,
          )
        ).map((columns) => fromLocal(entity, columns));
      const writes = closeOlderTimers(await open("feed"), await open("sleep"), await open("tummy"), nowIso);
      for (const item of writes) await this.writeEdit(item.kind, item.row);
      return writes.length > 0;
    });
    if (changed) this.onLocalWrite?.();
    return changed;
  }

  /**
   * Write an edit and queue it. The first edit of a synced row keeps a copy of what it
   * replaced; later edits before the upload keep that same copy.
   */
  private async writeEdit<E extends SyncEntity>(entity: E, row: EntityRows[E]): Promise<void> {
    const { table } = ENTITIES[entity];
    const before = await this.db.getFirstAsync<ColumnValues>(`select * from ${table} where id = ?`, row.id);
    const householdId = (before?.household_id as string | undefined) ?? (await this.householdForNew(row));
    // An editor never moves a row between households, even if its copy is stale.
    await this.upsert(entity, { ...row, householdId }, { except: ["household_id", "baby_id"] });
    const synced = before?.created_by ? fromLocal(entity, before) : null;
    await this.db.runAsync(
      `insert into outbox (entity, entity_id, household_id, base_json, base_revision) values (?, ?, ?, ?, ?)
       on conflict (entity, entity_id) do update set version = version + 1, attempts = 0, next_attempt_at = null`,
      entity,
      row.id,
      householdId,
      synced && JSON.stringify(synced),
      synced && (before?.revision as number | null),
    );
  }

  /** The first sign-in moves the log to the account's household. A screen opened before that still has the old id. */
  private async householdForNew(row: EntityRows[SyncEntity]): Promise<string> {
    const baby = "babyId" in row ? await this.read("baby", row.babyId) : null;
    return baby?.householdId ?? row.householdId;
  }

  private async upsert<E extends SyncEntity>(
    entity: E,
    row: EntityRows[E],
    options: { except?: string[]; revision?: number } = {},
  ): Promise<void> {
    const { table } = ENTITIES[entity];
    const columns: Record<string, SqlValue> = toLocal(entity, row);
    if (options.revision !== undefined) columns.revision = options.revision;
    const names = Object.keys(columns);
    const kept = new Set(["id", "created_at", ...(options.except ?? [])]);
    const updates = names
      .filter((name) => !kept.has(name))
      .map((name) =>
        name === "created_by" ? `created_by = coalesce(excluded.created_by, created_by)` : `${name} = excluded.${name}`,
      );
    await this.db.runAsync(
      `insert into ${table} (${names.join(", ")}) values (${names.map(() => "?").join(", ")})
       on conflict (id) do update set ${updates.join(", ")}`,
      ...Object.values(columns),
    );
  }

  // Used by the sync engine.

  /** Rows waiting for this household, babies first because the other rows reference them. */
  async listOutbox(householdId: string): Promise<OutboxEntry[]> {
    const rows = await this.db.getAllAsync<{
      entity: SyncEntity;
      entity_id: string;
      attempts: number;
      next_attempt_at: string | null;
    }>(
      `select entity, entity_id, attempts, next_attempt_at from outbox
       where household_id = ? and entity in (${SYNC_ENTITIES.map(() => "?").join(", ")})
       order by entity <> 'baby', rowid`,
      householdId,
      ...SYNC_ENTITIES,
    );
    return rows.map((row) => ({
      entity: row.entity,
      entityId: row.entity_id,
      attempts: row.attempts,
      nextAttemptAt: row.next_attempt_at,
    }));
  }

  async readPending<E extends SyncEntity>(entity: E, id: string): Promise<PendingRow<E> | null> {
    const queued = await this.readOutbox(entity, id);
    const row = await this.read(entity, id);
    return queued && row && { row, ...queued };
  }

  private async readOutbox<E extends SyncEntity>(entity: E, id: string): Promise<Omit<PendingRow<E>, "row"> | null> {
    const queued = await this.db.getFirstAsync<{
      version: number;
      base_json: string | null;
      base_revision: number | null;
    }>("select version, base_json, base_revision from outbox where entity = ? and entity_id = ?", entity, id);
    return (
      queued && {
        version: queued.version,
        base: queued.base_json ? (JSON.parse(queued.base_json) as EntityRows[E]) : null,
        baseRevision: queued.base_revision,
      }
    );
  }

  /**
   * Remember what a first upload sends. If the server saved it but the answer was lost, this
   * is the base for telling later edits here from edits a partner has made since.
   */
  rememberFirstUpload<E extends SyncEntity>(entity: E, row: EntityRows[E]): Promise<void> {
    return this.transaction(async () => {
      await this.db.runAsync(
        "update outbox set base_json = ? where entity = ? and entity_id = ? and base_json is null",
        JSON.stringify(row),
        entity,
        row.id,
      );
    });
  }

  /**
   * Store rows read from the server. A row with a queued edit is left alone; its upload will
   * find the newer revision and merge. Checking the outbox inside the transaction means an
   * edit made while the rows were downloading cannot be lost. True when a screen would change.
   */
  applyRemote<E extends SyncEntity>(entity: E, rows: readonly ServerRow<E>[]): Promise<boolean> {
    return this.transaction(async () => {
      let changed = false;
      for (const { row, revision } of rows) {
        if (await this.readOutbox(entity, row.id)) continue;
        const current = await this.db.getFirstAsync<ColumnValues>(
          `select * from ${ENTITIES[entity].table} where id = ?`,
          row.id,
        );
        if (typeof current?.revision === "number" && current.revision >= revision) continue;
        await this.upsert(entity, row, { revision });
        changed ||= !current || !sameContent(entity, fromLocal(entity, current), row);
      }
      return changed;
    });
  }

  /**
   * Record that the server now holds `server` as the outcome of uploading `sent`.
   * An edit made during the upload is replayed on top and stays queued.
   * True when a screen would change.
   */
  completeUpload<E extends SyncEntity>(entity: E, sent: PendingRow<E>, server: ServerRow<E>): Promise<boolean> {
    return this.transaction(async () => {
      const current = await this.read(entity, sent.row.id);
      const queued = await this.readOutbox(entity, sent.row.id);
      if (!current || !queued) return false;
      const unchanged = queued.version === sent.version;
      const next = unchanged ? server.row : mergeRows(entity, sent.row, current, server.row);
      await this.upsert(entity, next, { revision: server.revision });
      if (unchanged) {
        await this.db.runAsync("delete from outbox where entity = ? and entity_id = ?", entity, sent.row.id);
      } else {
        await this.db.runAsync(
          `update outbox set base_json = ?, base_revision = ?, attempts = 0, next_attempt_at = null
           where entity = ? and entity_id = ?`,
          JSON.stringify(server.row),
          server.revision,
          entity,
          sent.row.id,
        );
      }
      return !sameContent(entity, current, next);
    });
  }

  postponeUpload(entry: OutboxEntry, nextAttemptAt: string): Promise<void> {
    return this.transaction(async () => {
      await this.db.runAsync(
        "update outbox set attempts = ?, next_attempt_at = ? where entity = ? and entity_id = ?",
        entry.attempts + 1,
        nextAttemptAt,
        entry.entity,
        entry.entityId,
      );
    });
  }

  /** True when no account has synced this household, so the next sign-in may take it over. */
  async isUnclaimed(householdId: string): Promise<boolean> {
    const uploaded = SYNC_ENTITIES.map(
      (entity) => `select 1 from ${ENTITIES[entity].table} where household_id = ?1 and created_by is not null`,
    ).join(" union all ");
    const row = await this.db.getFirstAsync(
      // syncCursor is the key builds up to 1.3.38 wrote.
      `select 1 from settings where key in ('syncCursor:' || ?1, 'syncRevision:' || ?1) union all ${uploaded} limit 1`,
      householdId,
    );
    return row === null;
  }

  /** Show an empty, unclaimed log. The rows of the household shown before stay stored. */
  startEmptyHousehold(): Promise<void> {
    return this.setSetting("householdId", this.createId());
  }

  /** Move a signed-out log into the account's household and queue every row, in one step. */
  claimHousehold(fromId: string, toId: string): Promise<void> {
    return this.transaction(async () => {
      for (const entity of SYNC_ENTITIES) {
        const { table } = ENTITIES[entity];
        await this.db.runAsync(`update ${table} set household_id = ? where household_id = ?`, toId, fromId);
        await this.db.runAsync(
          `insert into outbox (entity, entity_id, household_id) select ?, id, household_id from ${table} where household_id = ?
           on conflict (entity, entity_id) do update set household_id = excluded.household_id`,
          entity,
          toId,
        );
      }
      await this.writeSetting("householdId", toId);
    });
  }
}
