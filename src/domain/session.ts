import type { SessionWrite } from "@/data/repository";
import {
  breastElapsedMs,
  endingSide,
  endNotBefore,
  isPaused,
  latestBottleDefaults,
  otherSide,
  pauseFeed,
  resumeFeed,
  startBottleFeed,
  startBreastFeed,
  stopFeed,
  type NewRow,
} from "@/domain/feeds";
import { isOverLimit } from "@/domain/limits";
import { startSleep } from "@/domain/sleep";
import { nextStamp } from "@/domain/stamp";
import type { Diaper, Feed, Side, Sleep } from "@/domain/types";

/**
 * Timer commands. Each one is pure and returns the rows to write in one batch,
 * so "stop this and start that" can never be half saved.
 * Only one timer runs at a time: starting anything ends whatever is running.
 */

type SessionLog = {
  feeds: readonly Feed[];
  sleeps: readonly Sleep[];
};

export type ActivityLog = SessionLog & { diapers: readonly Diaper[] };

export type Session = { kind: "feed"; row: Feed } | { kind: "sleep"; row: Sleep };

export type SessionStart = Side | "bottle" | "sleep";

function isOpen(row: Feed | Sleep): boolean {
  return row.endedAt == null && row.deletedAt == null;
}

/** Newest start first. Two phones can each start one before they sync, so there may be several. */
function openSessions(log: SessionLog): Session[] {
  const open: Session[] = [
    ...log.feeds.filter(isOpen).map((row) => ({ kind: "feed" as const, row })),
    ...log.sleeps.filter(isOpen).map((row) => ({ kind: "sleep" as const, row })),
  ];
  return open.sort(
    (a, b) => Date.parse(b.row.startedAt) - Date.parse(a.row.startedAt) || (a.row.id < b.row.id ? 1 : -1),
  );
}

export function runningSession(log: SessionLog): Session | null {
  return openSessions(log)[0] ?? null;
}

/** What a running session would be called on the start buttons. */
export function sessionStart(session: Session): SessionStart {
  if (session.kind === "sleep") return "sleep";
  if (session.row.kind === "bottle") return "bottle";
  return endingSide(session.row) ?? "left";
}

export function isSessionPaused(session: Session): boolean {
  return session.kind === "feed" && isPaused(session.row);
}

export function sessionElapsedMs(session: Session, nowMs: number): number {
  if (session.kind === "feed" && session.row.kind === "breast") return breastElapsedMs(session.row, nowMs);
  return Math.max(0, nowMs - Date.parse(session.row.startedAt));
}

/** A sleep that has run past the limit for one sleep, so someone probably forgot to stop it. */
export function looksForgotten(session: Session, nowMs: number): boolean {
  return session.kind === "sleep" && isOverLimit("sleep", sessionElapsedMs(session, nowMs));
}

/** `bottleMl` is the amount on screen when Stop was pressed, which may not be saved yet. */
export function stopSession(session: Session, nowIso: string, bottleMl?: number): SessionWrite {
  const updatedAt = nextStamp(session.row.updatedAt, nowIso);
  const endedAt = endNotBefore(session.row.startedAt, nowIso);
  if (session.kind === "sleep") return { kind: "sleep", row: { ...session.row, endedAt, updatedAt } };
  if (session.row.kind === "breast") return { kind: "feed", row: stopFeed(session.row, nowIso) };
  const defaults = latestBottleDefaults([]);
  return {
    kind: "feed",
    row: {
      ...session.row,
      endedAt,
      bottleMl: bottleMl ?? session.row.bottleMl ?? defaults.ml,
      bottleContents: session.row.bottleContents ?? defaults.contents,
      updatedAt,
    },
  };
}

function stopAll(log: SessionLog, nowIso: string, exceptId?: string): SessionWrite[] {
  return openSessions(log)
    .filter((session) => session.row.id !== exceptId)
    .map((session) => stopSession(session, nowIso));
}

/**
 * Starting the other breast is also how a feed switches sides: the running side is saved as
 * its own record. Starting what is already running resumes it if paused, else does nothing.
 */
export function startSession(log: SessionLog, start: SessionStart, input: NewRow): SessionWrite[] {
  const running = runningSession(log);
  if (running && sessionStart(running) === start) {
    const others = stopAll(log, input.nowIso, running.row.id);
    if (running.kind !== "feed" || !isPaused(running.row) || start === "bottle" || start === "sleep") return others;
    return [...others, { kind: "feed", row: resumeFeed(running.row, start, input.nowIso) }];
  }
  const ended = stopAll(log, input.nowIso);
  if (start === "sleep") return [...ended, { kind: "sleep", row: startSleep(input) }];
  if (start === "bottle") {
    return [...ended, { kind: "feed", row: startBottleFeed({ ...input, ...latestBottleDefaults(log.feeds) }) }];
  }
  return [...ended, { kind: "feed", row: startBreastFeed({ ...input, side: start }) }];
}

export function switchSide(log: SessionLog, input: NewRow): SessionWrite[] {
  const running = runningSession(log);
  if (running?.kind !== "feed" || running.row.kind !== "breast") return [];
  return startSession(log, otherSide(endingSide(running.row) ?? "left"), input);
}

export function togglePause(feed: Feed, nowIso: string): SessionWrite {
  const row = isPaused(feed) ? resumeFeed(feed, endingSide(feed) ?? "left", nowIso) : pauseFeed(feed, nowIso);
  return { kind: "feed", row };
}

/** Only the newest feed, or the newest sleep, can run again. */
export function canContinue(log: SessionLog, session: Session): boolean {
  if (session.row.endedAt == null) return false;
  const rows: readonly (Feed | Sleep)[] = session.kind === "feed" ? log.feeds : log.sleeps;
  return !rows.some((row) => row.deletedAt == null && Date.parse(row.startedAt) > Date.parse(session.row.startedAt));
}

const RECENTLY_MS = 30 * 60_000;

/** The session that ended a moment ago, for picking it up again after stopping too early. */
export function recentlyEnded(log: SessionLog, nowMs: number): Session | null {
  const sessions: Session[] = [
    ...log.feeds.map((row) => ({ kind: "feed" as const, row })),
    ...log.sleeps.map((row) => ({ kind: "sleep" as const, row })),
  ];
  const endedMs = (session: Session) => Date.parse(session.row.endedAt ?? "");
  const newest = sessions
    .filter((session) => nowMs - endedMs(session) <= RECENTLY_MS && canContinue(log, session))
    .sort((a, b) => endedMs(b) - endedMs(a))[0];
  return newest ?? null;
}

/** Reopens a finished session from its original start and ends anything else that is running. */
export function continueSession(log: SessionLog, session: Session, nowIso: string): SessionWrite[] {
  if (!canContinue(log, session)) return [];
  const ended = stopAll(log, nowIso, session.row.id);
  const updatedAt = nextStamp(session.row.updatedAt, nowIso);
  if (session.kind === "sleep") return [...ended, { kind: "sleep", row: { ...session.row, endedAt: null, updatedAt } }];
  const last = session.row.segments.length - 1;
  const segments = session.row.segments.map((segment, index) =>
    index === last ? { ...segment, endedAt: null } : segment,
  );
  return [...ended, { kind: "feed", row: { ...session.row, segments, endedAt: null, updatedAt } }];
}

/**
 * Moves the start of a running session. Null when the start is in the future,
 * or would land after the end of the first side of a feed that was paused.
 */
export function moveSessionStart(session: Session, startedAt: string, nowIso: string): SessionWrite | null {
  const startMs = Date.parse(startedAt);
  if (!Number.isFinite(startMs) || startMs > Date.parse(nowIso)) return null;
  const updatedAt = nextStamp(session.row.updatedAt, nowIso);
  if (session.kind === "sleep") return { kind: "sleep", row: { ...session.row, startedAt, updatedAt } };
  const [first, ...rest] = session.row.segments;
  if (!first) return { kind: "feed", row: { ...session.row, startedAt, updatedAt } };
  if (first.endedAt && startMs > Date.parse(first.endedAt)) return null;
  return {
    kind: "feed",
    row: { ...session.row, startedAt, segments: [{ ...first, startedAt }, ...rest], updatedAt },
  };
}

type UndoStep = { write: SessionWrite; before: SessionWrite["row"] | null };

/** Remembers the rows a batch is about to replace. Take it before committing. */
export function planUndo(log: ActivityLog, writes: readonly SessionWrite[]): UndoStep[] {
  return writes.map((write) => ({ write, before: findRow(log, write) }));
}

/**
 * Rows that reverse a batch: new rows are deleted, and changed rows get back their
 * running, ended, or deleted state. Anything edited since, such as a note or an amount, stays.
 */
export function undoWrites(log: ActivityLog, steps: readonly UndoStep[], nowIso: string): SessionWrite[] {
  return [...steps].reverse().map(({ write, before }) => {
    const current = findRow(log, write) ?? write.row;
    const updatedAt = nextStamp(current.updatedAt, nowIso);
    if (!before) return { kind: write.kind, row: { ...current, deletedAt: nowIso, updatedAt } } as SessionWrite;
    const state =
      "segments" in before
        ? { endedAt: before.endedAt, segments: before.segments }
        : "endedAt" in before
          ? { endedAt: before.endedAt }
          : {};
    return { kind: write.kind, row: { ...current, ...state, deletedAt: before.deletedAt, updatedAt } } as SessionWrite;
  });
}

function findRow(log: ActivityLog, write: SessionWrite): SessionWrite["row"] | null {
  const rows: readonly SessionWrite["row"][] =
    write.kind === "feed" ? log.feeds : write.kind === "sleep" ? log.sleeps : log.diapers;
  return rows.find((row) => row.id === write.row.id) ?? null;
}

export function deleteWrite(write: SessionWrite, nowIso: string): SessionWrite {
  return {
    kind: write.kind,
    row: { ...write.row, deletedAt: nowIso, updatedAt: nextStamp(write.row.updatedAt, nowIso) },
  } as SessionWrite;
}
