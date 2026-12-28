import { describe, expect, it } from "vitest";

import type { SessionWrite } from "@/data/repository";
import { pickedStartIso } from "@/domain/dates";
import { createDiaper } from "@/domain/diapers";
import {
  canContinue,
  continueSession,
  deleteWrite,
  moveSessionStart,
  planUndo,
  recentlyEnded,
  runningSession,
  sessionElapsedMs,
  sessionStart,
  startSession,
  stopSession,
  switchSide,
  togglePause,
  undoWrites,
  type ActivityLog,
  type Session,
  type SessionStart,
} from "@/domain/session";
import type { Feed } from "@/domain/types";

const empty: ActivityLog = { feeds: [], sleeps: [], diapers: [] };
const T0 = "2026-11-10T14:00:00.000Z";
const T1 = "2026-11-10T14:20:00.000Z";
const T2 = "2026-11-10T14:40:00.000Z";
const STARTS: SessionStart[] = ["left", "right", "bottle", "sleep"];

let nextId = 0;
const row = (nowIso: string) => ({ id: `row-${(nextId += 1)}`, householdId: "house", babyId: "baby", nowIso });

/** Applies writes the way SQLite does: upsert by id, and deleted rows leave the lists. */
function apply(log: ActivityLog, writes: readonly SessionWrite[]): ActivityLog {
  const upsert = <T extends { id: string; deletedAt: string | null }>(rows: readonly T[], next: T) =>
    [...rows.filter((item) => item.id !== next.id), next].filter((item) => item.deletedAt == null);
  return writes.reduce<ActivityLog>((current, write) => {
    if (write.kind === "feed") return { ...current, feeds: upsert(current.feeds, write.row) };
    if (write.kind === "sleep") return { ...current, sleeps: upsert(current.sleeps, write.row) };
    return { ...current, diapers: upsert(current.diapers, write.row) };
  }, log);
}

const start = (log: ActivityLog, what: SessionStart, at: string) => apply(log, startSession(log, what, row(at)));
const running = (log: ActivityLog): Session => {
  const session = runningSession(log);
  if (!session) throw new Error("nothing is running");
  return session;
};
const openCount = (log: ActivityLog) => [...log.feeds, ...log.sleeps].filter((item) => item.endedAt == null).length;

describe("starting", () => {
  it.each(STARTS)("starts %s when nothing is running", (what) => {
    const writes = startSession(empty, what, row(T0));
    expect(writes).toHaveLength(1);
    const session = running(apply(empty, writes));
    expect(sessionStart(session)).toBe(what);
    expect(session.row).toMatchObject({ startedAt: T0, endedAt: null });
  });

  const pairs = STARTS.flatMap((from) => STARTS.filter((to) => to !== from).map((to) => [from, to] as const));
  it.each(pairs)("replaces a running %s with %s in one batch, ended row first", (from, to) => {
    const log = start(empty, from, T0);
    const before = running(log).row.id;
    const writes = startSession(log, to, row(T1));
    expect(writes).toHaveLength(2);
    expect(writes[0]?.row).toMatchObject({ id: before, endedAt: T1 });
    const after = apply(log, writes);
    expect(openCount(after)).toBe(1);
    expect(sessionStart(running(after))).toBe(to);
  });

  it.each(STARTS)("does nothing when %s is already running", (what) => {
    expect(startSession(start(empty, what, T0), what, row(T1))).toEqual([]);
  });

  it("resumes a paused side instead of starting a second feed", () => {
    const log = start(empty, "left", T0);
    const paused = apply(log, [togglePause(running(log).row as Feed, T1)]);
    const resumed = apply(paused, startSession(paused, "left", row(T2)));
    expect(resumed.feeds).toHaveLength(1);
    expect(sessionElapsedMs(running(resumed), Date.parse(T2) + 60_000)).toBe(21 * 60_000);
  });

  it("ends every timer when two phones each left one running", () => {
    const left = start(empty, "left", T0);
    const both: ActivityLog = { ...left, sleeps: start(empty, "sleep", T1).sleeps };
    expect(openCount(both)).toBe(2);
    expect(sessionStart(running(both))).toBe("sleep");
    expect(openCount(start(both, "bottle", T2))).toBe(1);
  });
});

describe("stopping", () => {
  it.each(STARTS)("stops %s", (what) => {
    const log = start(empty, what, T0);
    const after = apply(log, [stopSession(running(log), T1)]);
    expect(runningSession(after)).toBeNull();
    expect([...after.feeds, ...after.sleeps][0]).toMatchObject({ startedAt: T0, endedAt: T1 });
  });

  it("saves the amount on screen, and otherwise the saved one", () => {
    const bottle = running(start(empty, "bottle", T0));
    expect(stopSession(bottle, T1, 130).row).toMatchObject({ bottleMl: 130 });
    expect(stopSession(bottle, T1).row).toMatchObject({ bottleMl: 90 });
  });

  it("keeps real elapsed time across midnight", () => {
    const start2350 = new Date(2026, 10, 10, 23, 50).toISOString();
    const end0020 = new Date(2026, 10, 11, 0, 20).toISOString();
    const log = start(empty, "sleep", start2350);
    const sleep = running(log);
    expect(sessionElapsedMs(sleep, Date.parse(end0020))).toBe(30 * 60_000);
    expect(stopSession(sleep, end0020).row).toMatchObject({ startedAt: start2350, endedAt: end0020 });
  });
});

describe("a phone clock that moved backwards", () => {
  const earlier = "2026-11-10T13:30:00.000Z";

  it.each(STARTS)("ends %s at its start, never before it, with a newer stamp", (what) => {
    const session = running(start(empty, what, T0));
    expect(sessionElapsedMs(session, Date.parse(earlier))).toBe(0);
    const stopped = stopSession(session, earlier).row;
    expect(stopped).toMatchObject({ endedAt: T0 });
    expect(stopped.updatedAt > session.row.updatedAt).toBe(true);
    if ("segments" in stopped) {
      for (const segment of stopped.segments) expect(segment.endedAt).toBe(T0);
    }
  });

  it("still leaves one timer when something else starts", () => {
    const log = start(start(empty, "sleep", T0), "left", earlier);
    expect(openCount(log)).toBe(1);
    expect(sessionStart(running(log))).toBe("left");
  });
});

describe("switching side", () => {
  it("saves the first side and starts the other as its own record", () => {
    const log = start(empty, "left", T0);
    const writes = switchSide(log, row(T1));
    expect(writes).toHaveLength(2);
    const after = apply(log, writes);
    expect(after.feeds).toHaveLength(2);
    expect(sessionStart(running(after))).toBe("right");
    expect(running(after).row.startedAt).toBe(T1);
  });

  it.each(["bottle", "sleep"] as const)("does nothing for %s", (what) => {
    expect(switchSide(start(empty, what, T0), row(T1))).toEqual([]);
  });
});

describe("continuing", () => {
  const stopped = (what: SessionStart) => {
    const log = start(empty, what, T0);
    const write = stopSession(running(log), T1);
    return { log: apply(log, [write]), session: write as Session };
  };

  it.each(STARTS)("runs %s again from its original start", (what) => {
    const { log, session } = stopped(what);
    const after = apply(log, continueSession(log, session, T2));
    expect(running(after).row).toMatchObject({ id: session.row.id, startedAt: T0, endedAt: null });
    expect(sessionElapsedMs(running(after), Date.parse(T2))).toBe(40 * 60_000);
  });

  it("ends whatever else is running in the same batch", () => {
    const { log, session } = stopped("left");
    const busy = start(log, "sleep", T1);
    const writes = continueSession(busy, session, T2);
    expect(writes).toHaveLength(2);
    expect(openCount(apply(busy, writes))).toBe(1);
  });

  it("is only offered for the newest entry of its kind", () => {
    const { log, session } = stopped("left");
    expect(canContinue(log, session)).toBe(true);
    const newer = start(log, "bottle", T2);
    expect(canContinue(newer, session)).toBe(false);
    expect(continueSession(newer, session, T2)).toEqual([]);
    expect(canContinue(newer, running(newer))).toBe(false);
  });
});

describe("moving a start", () => {
  it.each(STARTS)("moves %s, including the segment a breastfeed counts from", (what) => {
    const session = running(start(empty, what, T1));
    const moved = moveSessionStart(session, T0, T2) as Session;
    expect(moved.row.startedAt).toBe(T0);
    expect(sessionElapsedMs(moved, Date.parse(T2))).toBe(40 * 60_000);
  });

  it("rejects the future, and a start after the first side was paused", () => {
    const session = running(start(empty, "left", T0));
    expect(moveSessionStart(session, T2, T1)).toBeNull();
    const paused = togglePause(session.row as Feed, T1) as Session;
    expect(moveSessionStart(paused, T2, T2)).toBeNull();
  });

  it("reads a late-evening time picked after midnight as yesterday", () => {
    const now = new Date(2026, 10, 11, 0, 10).toISOString();
    expect(pickedStartIso("2026-11-11", "23:50", now)).toBe(new Date(2026, 10, 10, 23, 50).toISOString());
    expect(pickedStartIso("2026-11-11", "00:05", now)).toBe(new Date(2026, 10, 11, 0, 5).toISOString());
    expect(pickedStartIso("2026-11-10", "23:50", now)).toBe(new Date(2026, 10, 10, 23, 50).toISOString());
  });
});

describe("undo", () => {
  it.each(STARTS)("reverses starting %s over another timer", (what) => {
    const log = start(empty, what === "sleep" ? "left" : "sleep", T0);
    const writes = startSession(log, what, row(T1));
    const steps = planUndo(log, writes);
    const after = apply(log, writes);
    const undone = apply(after, undoWrites(after, steps, T2));
    expect(running(undone).row.id).toBe(running(log).row.id);
    expect([...undone.feeds, ...undone.sleeps]).toHaveLength(1);
  });

  it("restarts a stopped timer but keeps edits made after it stopped", () => {
    const log = start(empty, "bottle", T0);
    const writes = [stopSession(running(log), T1, 120)];
    const steps = planUndo(log, writes);
    const after = apply(log, writes);
    const edited: ActivityLog = { ...after, feeds: after.feeds.map((feed) => ({ ...feed, note: "sleepy" })) };
    expect(running(apply(edited, undoWrites(edited, steps, T2))).row).toMatchObject({
      endedAt: null,
      note: "sleepy",
      bottleMl: 120,
    });
  });

  it("removes a logged change and brings back a deleted one", () => {
    const diaper: SessionWrite = { kind: "diaper", row: createDiaper({ ...row(T0), kind: "pee" }) };
    const logged = apply(empty, [diaper]);
    expect(apply(logged, undoWrites(logged, planUndo(empty, [diaper]), T1)).diapers).toEqual([]);

    const removal = deleteWrite(diaper, T1);
    const steps = planUndo(logged, [removal]);
    const deleted = apply(logged, [removal]);
    expect(deleted.diapers).toEqual([]);
    const restored = undoWrites(deleted, steps, T2);
    expect(apply(deleted, restored).diapers).toHaveLength(1);
    expect((restored[0]?.row.updatedAt ?? "") > removal.row.updatedAt).toBe(true);
  });
});

it("offers the session that just ended, for half an hour", () => {
  const started = apply(empty, startSession(empty, "left", row(T0)));
  const session = runningSession(started);
  if (!session) throw new Error("not running");
  const ended = apply(started, [stopSession(session, T1)]);
  expect(recentlyEnded(started, Date.parse(T1))).toBeNull();
  expect(recentlyEnded(ended, Date.parse(T2))?.row.id).toBe(session.row.id);
  expect(recentlyEnded(ended, Date.parse(T1) + 31 * 60_000)).toBeNull();
});
