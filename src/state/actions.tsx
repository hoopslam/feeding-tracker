import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { createId } from "@/data/id";
import type { SessionWrite } from "@/data/repository";
import { createDiaper } from "@/domain/diapers";
import { applySleepDraft, sleepDraft, type DraftError, type SleepDraft } from "@/domain/entryDraft";
import type { NewRow } from "@/domain/feeds";
import {
  deleteWrite,
  startSession,
  stopSession,
  togglePause,
  type Session,
  type SessionStart,
} from "@/domain/session";
import { nextStamp } from "@/domain/stamp";
import { finishedTummy } from "@/domain/tummy";
import type { DiaperKind, Feed, HeightEntry, Sleep, WeightEntry } from "@/domain/types";
import { useLogStore, type LogData } from "@/state/log";
import { useT } from "@/state/settings";
import { tapHaptic } from "@/ui/haptics";

/**
 * Every command that changes the log from a button, and the message bar they share.
 * The bar only appears when something was not saved, and offers to try again.
 */

type Toast = { text: string; retry: () => void };

export type Actions = {
  start: (start: SessionStart) => Promise<boolean>;
  /** Pass the amount on screen when a bottle is stopped, since it may still be unsaved. */
  stop: (session: Session, bottleMl?: number) => Promise<boolean>;
  /** Ends a sleep left running at the time picked. Returns what is wrong with that time, if anything. */
  setWakeTime: (sleep: Sleep, woke: SleepDraft["end"]) => Promise<DraftError | null>;
  togglePause: (feed: Feed) => Promise<boolean>;
  logChange: (kind: DiaperKind) => Promise<boolean>;
  /** Tummy time that ended just now. Like a change, it leaves a running timer alone. */
  logTummy: (minutes: number) => Promise<boolean>;
  remove: (entry: SessionWrite) => Promise<boolean>;
  removeWeight: (row: WeightEntry) => Promise<boolean>;
  removeHeight: (row: HeightEntry) => Promise<boolean>;
  /** Runs something that saves and reports a failure in the message bar. */
  attempt: (task: () => Promise<void>) => Promise<boolean>;
};

const ActionsContext = createContext<Actions | null>(null);
const ToastContext = createContext<{ toast: Toast | null; dismiss: () => void } | null>(null);

const nowIso = () => new Date().toISOString();

export function ActionsProvider({ children }: { children: ReactNode }) {
  const store = useLogStore();
  const t = useT();
  const [toast, setToast] = useState<Toast | null>(null);
  const words = useRef(t);
  const busy = useRef(false);

  useEffect(() => {
    words.current = t;
  }, [t]);

  const actions = useMemo<Actions>(() => {
    /** One command at a time, so a double tap cannot save twice. */
    const attempt = async (task: () => Promise<void>): Promise<boolean> => {
      if (busy.current) return false;
      busy.current = true;
      try {
        await task();
        setToast(null);
        return true;
      } catch {
        setToast({ text: words.current("saveFailed"), retry: () => void attempt(task) });
        return false;
      } finally {
        busy.current = false;
      }
    };

    /** `build` runs once, so trying again saves the same rows instead of new ones. */
    const perform = (build: (log: LogData) => SessionWrite[]) => {
      const writes = build(store.current());
      if (writes.length === 0) return Promise.resolve(false);
      tapHaptic();
      return attempt(() => store.commit(writes));
    };

    const newRow = (log: LogData): NewRow => ({
      id: createId(),
      householdId: log.householdId,
      babyId: log.baby?.id ?? "",
      nowIso: nowIso(),
    });

    const removed = <T extends WeightEntry | HeightEntry>(row: T): T => {
      const at = nowIso();
      return { ...row, deletedAt: at, updatedAt: nextStamp(row.updatedAt, at) };
    };

    const removeMeasurement = (save: () => Promise<void>) => {
      tapHaptic();
      return attempt(save);
    };

    return {
      attempt,
      start: (start) => perform((log) => (log.baby ? startSession(log, start, newRow(log)) : [])),
      stop: (session, bottleMl) => perform(() => [stopSession(session, nowIso(), bottleMl)]),
      setWakeTime: async (sleep, woke) => {
        const { row, error } = applySleepDraft(sleep, { ...sleepDraft(sleep), end: woke }, nowIso());
        if (!row) return error;
        await perform(() => [{ kind: "sleep", row }]);
        return null;
      },
      togglePause: (feed) => perform(() => [togglePause(feed, nowIso())]),
      logChange: (kind) =>
        perform((log) => (log.baby ? [{ kind: "diaper", row: createDiaper({ ...newRow(log), kind }) }] : [])),
      logTummy: (minutes) =>
        perform((log) => (log.baby ? [{ kind: "tummy", row: finishedTummy(newRow(log), minutes) }] : [])),
      remove: (entry) => perform(() => [deleteWrite(entry, nowIso())]),
      removeWeight: (row) => {
        const next = removed(row);
        return removeMeasurement(() => store.saveWeight(next));
      },
      removeHeight: (row) => {
        const next = removed(row);
        return removeMeasurement(() => store.saveHeight(next));
      },
    };
  }, [store]);

  const dismiss = useCallback(() => setToast(null), []);
  const bar = useMemo(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ActionsContext.Provider value={actions}>
      <ToastContext.Provider value={bar}>{children}</ToastContext.Provider>
    </ActionsContext.Provider>
  );
}

export function useActions(): Actions {
  const value = useContext(ActionsContext);
  if (!value) throw new Error("useActions must be used inside ActionsProvider");
  return value;
}

export function useToast() {
  const value = useContext(ToastContext);
  if (!value) throw new Error("useToast must be used inside ActionsProvider");
  return value;
}
