import { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

import type { SessionWrite } from "@/data/repository";
import { getRepository } from "@/data/sqliteRepository";
import type { Baby, Diaper, Feed, HeightEntry, Sleep, TummyTime, WeightEntry } from "@/domain/types";
import { createLatestRead } from "@/state/latestRead";

/**
 * Everything logged for the current baby, held in memory.
 * SQLite stays the source of truth: a write is saved there first and only then shown.
 */

export type LogData = {
  householdId: string;
  baby: Baby | null;
  feeds: readonly Feed[];
  diapers: readonly Diaper[];
  sleeps: readonly Sleep[];
  tummies: readonly TummyTime[];
  weights: readonly WeightEntry[];
  heights: readonly HeightEntry[];
};

type LogState = LogData & { status: "loading" | "ready" | "failed" };

export type LogStore = {
  /** The log as of now. Event handlers use it so a stale render cannot decide what to write. */
  current: () => LogState;
  subscribe: (listener: () => void) => () => void;
  reload: () => Promise<void>;
  /** Saves the rows in one transaction. */
  commit: (writes: readonly SessionWrite[]) => Promise<void>;
  saveBaby: (baby: Baby) => Promise<void>;
  saveWeight: (row: WeightEntry) => Promise<void>;
  saveHeight: (row: HeightEntry) => Promise<void>;
};

const EMPTY: LogState = {
  status: "loading",
  householdId: "",
  baby: null,
  feeds: [],
  diapers: [],
  sleeps: [],
  tummies: [],
  weights: [],
  heights: [],
};

const LogStoreContext = createContext<LogStore | null>(null);

async function readLog(): Promise<LogData> {
  const repository = await getRepository();
  const householdId = await repository.getHouseholdId();
  const baby = await repository.getBaby();
  if (!baby) return { ...EMPTY, householdId };
  const [feeds, diapers, sleeps, tummies, weights, heights] = await Promise.all([
    repository.listFeeds(baby.id),
    repository.listDiapers(baby.id),
    repository.listSleeps(baby.id),
    repository.listTummies(baby.id),
    repository.listWeights(baby.id),
    repository.listHeights(baby.id),
  ]);
  return { householdId, baby, feeds, diapers, sleeps, tummies, weights, heights };
}

function upsert<T extends { id: string; deletedAt: string | null }>(rows: readonly T[], row: T): readonly T[] {
  const index = rows.findIndex((item) => item.id === row.id);
  if (row.deletedAt != null) return rows.filter((item) => item.id !== row.id);
  return index < 0 ? [row, ...rows] : rows.map((item, at) => (at === index ? row : item));
}

function withWrite(log: LogState, write: SessionWrite): LogState {
  if (write.kind === "feed") return { ...log, feeds: upsert(log.feeds, write.row) };
  if (write.kind === "sleep") return { ...log, sleeps: upsert(log.sleeps, write.row) };
  if (write.kind === "tummy") return { ...log, tummies: upsert(log.tummies, write.row) };
  return { ...log, diapers: upsert(log.diapers, write.row) };
}

function createLogStore(): LogStore {
  let state = EMPTY;
  const listeners = new Set<() => void>();

  const show = (next: LogState) => {
    state = next;
    listeners.forEach((listener) => listener());
  };
  const reads = createLatestRead(readLog, (data) => show({ ...data, status: "ready" }));
  const saved = (next: LogState) => {
    show(next);
    // The rows are already on screen, so a failed read here loses nothing.
    reads.wrote().catch(() => undefined);
  };

  return {
    current: () => state,
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    reload: async () => {
      try {
        await reads.load();
      } catch (error) {
        if (state.status !== "ready") show({ ...state, status: "failed" });
        throw error;
      }
    },
    commit: async (writes) => {
      await (await getRepository()).commitBatch(writes);
      saved(writes.reduce(withWrite, state));
    },
    saveBaby: async (baby) => {
      await (await getRepository()).saveBaby(baby);
      saved({ ...state, baby });
    },
    saveWeight: async (row) => {
      await (await getRepository()).saveWeight(row);
      saved({ ...state, weights: upsert(state.weights, row) });
    },
    saveHeight: async (row) => {
      await (await getRepository()).saveHeight(row);
      saved({ ...state, heights: upsert(state.heights, row) });
    },
  };
}

export function LogProvider({ children }: { children: ReactNode }) {
  const [store] = useState(createLogStore);
  useEffect(() => {
    // A failure shows through `status`.
    store.reload().catch(() => undefined);
  }, [store]);
  return <LogStoreContext.Provider value={store}>{children}</LogStoreContext.Provider>;
}

export function useLogStore(): LogStore {
  const store = useContext(LogStoreContext);
  if (!store) throw new Error("useLogStore must be used inside LogProvider");
  return store;
}

export function useLog(): LogState {
  const store = useLogStore();
  return useSyncExternalStore(store.subscribe, store.current, store.current);
}
