import { randomUUID } from "node:crypto";

import { createRepository } from "@/data/createRepository";
import type { Database } from "@/data/database";
import { ENTITIES, SYNC_ENTITIES, type ColumnValues } from "@/data/entities";
import { LocalStore } from "@/data/localStore";
import { migrate } from "@/data/schema";
import type { Baby, Diaper, Feed, Sleep, TummyTime } from "@/domain/types";
import type { Remote, SyncUser } from "@/sync/remote";
import { createSyncEngine, type SyncSnapshot } from "@/sync/syncEngine";

import { openNodeDatabase } from "./nodeDatabase";
import { createPostgresRemote } from "./postgresRemote";
import type { TestServer } from "./server";

type Call = keyof Remote;
type Hook = (call: Call, args: readonly unknown[]) => void | Promise<void>;

class NetworkError extends Error {
  constructor() {
    super("Network request failed");
  }
}

export type Phone = Awaited<ReturnType<typeof createPhone>>;

/**
 * One phone: the real repository, store, and sync engine on its own SQLite database.
 * `network.before` runs before a request reaches the server and `network.after` once the
 * server has committed it, so throwing from `after` is a lost response. Either may also act
 * for someone else, which places that action exactly between two of this phone's requests.
 */
export async function createPhone(server: TestServer, options: { db?: Database; startAt?: string } = {}) {
  const db = options.db ?? openNodeDatabase();
  await migrate(db);
  const store = new LocalStore(db, randomUUID);
  const repository = createRepository(db, store);

  const network: { online: boolean; before?: Hook; after?: Hook } = { online: true };
  const clock = { ms: Date.parse(options.startAt ?? "2026-12-01T08:00:00.000Z") };
  let user: SyncUser | null = null;
  let status!: SyncSnapshot;
  let reloads = 0;

  const real = createPostgresRemote(server, () => user);
  const remote = new Proxy(real, {
    get(target, name: Call) {
      return async (...args: unknown[]) => {
        await network.before?.(name, args);
        const result = await (target[name] as (...args: unknown[]) => Promise<unknown>)(...args);
        await network.after?.(name, args);
        return result;
      };
    },
  });

  const engine = createSyncEngine({
    store,
    remote,
    hooks: {
      reload: async () => {
        reloads += 1;
      },
      onStatus: (next) => {
        status = next;
      },
    },
    now: () => clock.ms,
    isOnline: async () => network.online,
    schedule: () => () => {},
    watch: () => {},
  });

  const nowIso = () => new Date(clock.ms).toISOString();
  const newRow = async () => ({
    id: randomUUID() as string,
    householdId: await repository.getHouseholdId(),
    note: null,
    createdAt: nowIso(),
    updatedAt: nowIso(),
    deletedAt: null,
  });

  return {
    db,
    store,
    repository,
    engine,
    network,
    clock,
    nowIso,
    get status() {
      return status;
    },
    get reloads() {
      return reloads;
    },
    signIn(id: string | null) {
      user = id ? { id, email: "someone@example.com" } : null;
    },
    refresh: () => engine.refreshPending(),
    /** One sync cycle. Returns how it ended. */
    async sync(): Promise<SyncSnapshot> {
      await engine.syncNow();
      return status;
    },
    async addBaby(name = "Baby"): Promise<Baby> {
      const { note: _note, ...row } = await newRow();
      const baby: Baby = { ...row, name, sex: "female", birthDate: "2026-10-01", birthTime: "08:30", birthWeightG: 3300 };
      await repository.saveBaby(baby);
      return baby;
    },
    async addDiaper(change: Partial<Diaper> = {}): Promise<Diaper> {
      const baby = (await repository.getBaby())!;
      const row: Diaper = { ...(await newRow()), babyId: baby.id, kind: "pee", at: nowIso(), poopColor: null, ...change };
      await repository.saveDiaper(row);
      return row;
    },
    async startSleep(change: Partial<Sleep> = {}): Promise<Sleep> {
      const baby = (await repository.getBaby())!;
      const row: Sleep = { ...(await newRow()), babyId: baby.id, startedAt: nowIso(), endedAt: null, ...change };
      await repository.saveSleep(row);
      return row;
    },
    async startTummy(change: Partial<TummyTime> = {}): Promise<TummyTime> {
      const baby = (await repository.getBaby())!;
      const row: TummyTime = { ...(await newRow()), babyId: baby.id, startedAt: nowIso(), endedAt: null, ...change };
      await repository.commitBatch([{ kind: "tummy", row }]);
      return row;
    },
    async startFeed(change: Partial<Feed> = {}): Promise<Feed> {
      const baby = (await repository.getBaby())!;
      const row: Feed = {
        ...(await newRow()),
        babyId: baby.id,
        kind: "breast",
        startedAt: nowIso(),
        endedAt: null,
        segments: [{ side: "left", startedAt: nowIso(), endedAt: null }],
        bottleMl: null,
        bottleContents: null,
        ...change,
      };
      await repository.saveFeed(row);
      return row;
    },
    async editDiaper(id: string, change: Partial<Diaper>): Promise<void> {
      await repository.saveDiaper({ ...(await repository.getDiaperById(id))!, ...change, updatedAt: nowIso() });
    },
    /** Every synced row of a household, for comparing one phone with another. */
    async contents(householdId: string): Promise<Record<string, ColumnValues[]>> {
      const tables = SYNC_ENTITIES.map(async (entity) => {
        const { table } = ENTITIES[entity];
        return [table, await db.getAllAsync<ColumnValues>(`select * from ${table} where household_id = ? order by id`, householdId)];
      });
      return Object.fromEntries(await Promise.all(tables));
    },
  };
}

/** Two phones of two caregivers in one household, both synced and showing the same baby. */
export async function createPair(server: TestServer) {
  const [mom, dad] = [await createPhone(server), await createPhone(server)];
  const [momId, dadId] = [await server.createUser(), await server.createUser()];
  mom.signIn(momId);
  dad.signIn(dadId);
  const baby = await mom.addBaby();
  await mom.sync();
  const household = await mom.repository.getHouseholdId();
  const { code } = await mom.engine.createInvite();
  await dad.engine.acceptInviteCode(code);
  return { mom, dad, momId, dadId, household, baby };
}

/** Run `hook` on the first matching call only. */
export function once(name: Call, hook: () => void | Promise<void>, matches: (args: readonly unknown[]) => boolean = () => true): Hook {
  let done = false;
  return async (call, args) => {
    if (done || call !== name || !matches(args)) return;
    done = true;
    await hook();
  };
}

export const dropConnection = () => {
  throw new NetworkError();
};
