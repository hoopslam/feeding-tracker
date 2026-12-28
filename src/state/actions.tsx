import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { createId } from "@/data/id";
import type { SessionWrite } from "@/data/repository";
import { createDiaper } from "@/domain/diapers";
import { applySleepDraft, sleepDraft, type DraftError, type SleepDraft } from "@/domain/entryDraft";
import type { NewRow } from "@/domain/feeds";
import {
  continueSession,
  deleteWrite,
  moveSessionStart,
  planUndo,
  sessionStart,
  startSession,
  stopSession,
  switchSide,
  togglePause,
  undoWrites,
  type Session,
  type SessionStart,
} from "@/domain/session";
import { nextStamp } from "@/domain/stamp";
import type { DiaperKind, Feed, HeightEntry, Sleep, WeightEntry } from "@/domain/types";
import type { MessageKey } from "@/i18n";
import { useLogStore, type LogData } from "@/state/log";
import { useT } from "@/state/settings";
import { tapHaptic } from "@/ui/haptics";

/**
 * Every command that changes the log from a button, and the one message bar they share.
 * A command saves, then offers Undo. A failed save says so and offers to try again.
 */

type ToastAction = { label: string; run: () => void };

type Toast = {
  id: number;
  failed: boolean;
  text: string;
  action: ToastAction | null;
  /** Quick follow-ups, shown beside the action. */
  more?: readonly ToastAction[];
};

export type Actions = {
  start: (start: SessionStart) => Promise<boolean>;
  /** Pass the amount on screen when a bottle is stopped, since it may still be unsaved. */
  stop: (session: Session, bottleMl?: number) => Promise<boolean>;
  /** Ends a sleep left running at the time picked. Returns what is wrong with that time, if anything. */
  setWakeTime: (sleep: Sleep, woke: SleepDraft["end"]) => Promise<DraftError | null>;
  switchSide: () => Promise<boolean>;
  togglePause: (feed: Feed) => Promise<boolean>;
  continueSession: (session: Session) => Promise<boolean>;
  moveStart: (session: Session, startedAt: string) => Promise<boolean>;
  logChange: (kind: DiaperKind) => Promise<boolean>;
  remove: (entry: SessionWrite) => Promise<boolean>;
  removeWeight: (row: WeightEntry) => Promise<boolean>;
  removeHeight: (row: HeightEntry) => Promise<boolean>;
  /** Runs something that saves and reports a failure in the message bar. */
  attempt: (task: () => Promise<void>) => Promise<boolean>;
};

const ActionsContext = createContext<Actions | null>(null);
const ToastContext = createContext<{ toast: Toast | null; dismiss: () => void } | null>(null);

const START_NAME: Record<SessionStart, MessageKey> = {
  left: "left",
  right: "right",
  bottle: "bottle",
  sleep: "sleep",
};

const ENTRY_NAME: Record<SessionWrite["kind"], MessageKey> = {
  feed: "feed",
  sleep: "sleep",
  diaper: "change",
};

const nowIso = () => new Date().toISOString();

export function ActionsProvider({ children }: { children: ReactNode }) {
  const store = useLogStore();
  const t = useT();
  const [toast, setToast] = useState<Toast | null>(null);
  const words = useRef(t);
  const busy = useRef(false);
  const nextToast = useRef(0);

  useEffect(() => {
    words.current = t;
  }, [t]);

  const actions = useMemo<Actions>(() => {
    const show = (next: Omit<Toast, "id">) => {
      nextToast.current += 1;
      setToast({ ...next, id: nextToast.current });
    };

    /** One command at a time, so a double tap cannot save twice. */
    const attempt = async (task: () => Promise<void>): Promise<boolean> => {
      if (busy.current) return false;
      busy.current = true;
      try {
        await task();
        return true;
      } catch {
        show({
          failed: true,
          text: words.current("saveFailed"),
          action: { label: words.current("tryAgain"), run: () => void attempt(task) },
        });
        return false;
      } finally {
        busy.current = false;
      }
    };

    const offerUndo = (text: string, undo: () => Promise<void>, more?: Toast["more"]) =>
      show({
        failed: false,
        text,
        action: {
          label: words.current("undo"),
          run: () => void attempt(undo).then((undone) => undone && setToast(null)),
        },
        more,
      });

    /** `build` runs once, so trying again saves the same rows instead of new ones. */
    const perform = (
      build: (log: LogData) => SessionWrite[],
      text?: (writes: SessionWrite[]) => string,
      more?: Toast["more"],
    ) => {
      const log = store.current();
      const writes = build(log);
      if (writes.length === 0) return Promise.resolve(false);
      tapHaptic();
      const undo = planUndo(log, writes);
      return attempt(async () => {
        await store.commit(writes);
        if (!text) return;
        offerUndo(text(writes), () => store.commit(undoWrites(store.current(), undo, nowIso())), more);
      });
    };

    const newRow = (log: LogData): NewRow => ({
      id: createId(),
      householdId: log.householdId,
      babyId: log.baby?.id ?? "",
      nowIso: nowIso(),
    });

    const startedText = (writes: SessionWrite[]) => {
      const started = writes[writes.length - 1] as Session;
      const text = words.current("didStart", { what: words.current(START_NAME[sessionStart(started)]) });
      const ended = writes.length > 1 ? (writes[0] as Session) : null;
      if (!ended) return text;
      return `${words.current("didStop", { what: words.current(START_NAME[sessionStart(ended)]) })} · ${text}`;
    };

    const removeMeasurement = <T extends WeightEntry | HeightEntry>(
      row: T,
      name: MessageKey,
      save: (row: T) => Promise<void>,
    ) => {
      tapHaptic();
      const at = nowIso();
      const removed = { ...row, deletedAt: at, updatedAt: nextStamp(row.updatedAt, at) };
      return attempt(async () => {
        await save(removed);
        offerUndo(words.current("didDelete", { what: words.current(name) }), () =>
          save({ ...row, updatedAt: nextStamp(removed.updatedAt, nowIso()) }),
        );
      });
    };

    const logChange = (kind: DiaperKind) =>
      perform(
        (log) => (log.baby ? [{ kind: "diaper", row: createDiaper({ ...newRow(log), kind }) }] : []),
        () => words.current("didLog", { what: words.current(kind) }),
      );

    /** A change often follows a feed. */
    const changeChips = () =>
      (["pee", "poop"] as const).map((kind) => ({ label: words.current(kind), run: () => void logChange(kind) }));

    return {
      attempt,
      start: (start) => perform((log) => (log.baby ? startSession(log, start, newRow(log)) : []), startedText),
      stop: (session, bottleMl) =>
        perform(
          () => [stopSession(session, nowIso(), bottleMl)],
          () => words.current("didStop", { what: words.current(START_NAME[sessionStart(session)]) }),
          session.kind === "feed" ? changeChips() : undefined,
        ),
      setWakeTime: async (sleep, woke) => {
        const { row, error } = applySleepDraft(sleep, { ...sleepDraft(sleep), end: woke }, nowIso());
        if (!row) return error;
        await perform(
          () => [{ kind: "sleep", row }],
          () => words.current("didStop", { what: words.current("sleep") }),
        );
        return null;
      },
      switchSide: () => perform((log) => switchSide(log, newRow(log)), startedText),
      togglePause: (feed) => perform(() => [togglePause(feed, nowIso())]),
      continueSession: (session) =>
        perform(
          (log) => continueSession(log, session, nowIso()),
          () => words.current("didContinue", { what: words.current(START_NAME[sessionStart(session)]) }),
        ),
      moveStart: (session, startedAt) =>
        perform(() => {
          const write = moveSessionStart(session, startedAt, nowIso());
          return write ? [write] : [];
        }),
      logChange,
      remove: (entry) =>
        perform(
          () => [deleteWrite(entry, nowIso())],
          () => words.current("didDelete", { what: words.current(ENTRY_NAME[entry.kind]) }),
        ),
      removeWeight: (row) => removeMeasurement(row, "weight", store.saveWeight),
      removeHeight: (row) => removeMeasurement(row, "height", store.saveHeight),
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
