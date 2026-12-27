import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it } from "vitest";

import { createRepository } from "@/data/createRepository";
import { LocalStore } from "@/data/localStore";
import type { Repository } from "@/data/repository";
import { migrate } from "@/data/schema";
import type { Diaper, Sleep } from "@/domain/types";

import { openNodeDatabase } from "../../tests/support/nodeDatabase";

const AT = "2026-12-01T08:00:00.000Z";
const shared = { householdId: "h", babyId: "b", note: null, createdAt: AT, updatedAt: AT, deletedAt: null };
const diaper = (id: string): Diaper => ({ ...shared, id, kind: "pee", at: AT, poopColor: null });
const sleep = (id: string): Sleep => ({ ...shared, id, startedAt: AT, endedAt: AT });

let sqlite: DatabaseSync;
let store: LocalStore;
let repository: Repository;
let ids = 0;

beforeEach(async () => {
  sqlite = new DatabaseSync(":memory:");
  const db = openNodeDatabase(sqlite);
  await migrate(db);
  store = new LocalStore(db, () => `id-${(ids += 1)}`);
  repository = createRepository(db, store);
});

const breakOutbox = (when: string) =>
  sqlite.exec(`create trigger broken before insert on outbox when ${when} begin select raise(abort, 'disk'); end`);

describe("edits", () => {
  it("saves a row and its outbox entry together or not at all", async () => {
    breakOutbox("true");
    await expect(repository.saveDiaper(diaper("a"))).rejects.toThrow("disk");
    expect(await repository.getDiaperById("a")).toBeNull();
  });

  it("commits a batch whole or not at all", async () => {
    breakOutbox("new.entity = 'diaper'");
    const batch = [{ kind: "sleep", row: sleep("s") }, { kind: "diaper", row: diaper("d") }] as const;
    await expect(repository.commitBatch(batch)).rejects.toThrow("disk");
    expect(await repository.getSleepById("s")).toBeNull();
  });

  it("does not roll back a save that overlaps a failing one", async () => {
    breakOutbox("new.entity = 'sleep'");
    const results = await Promise.allSettled([
      repository.saveSleep(sleep("s")),
      repository.saveDiaper(diaper("d")),
      repository.setSetting("locale", "ko"),
    ]);
    expect(results.map((result) => result.status)).toEqual(["rejected", "fulfilled", "fulfilled"]);
    expect(await repository.getDiaperById("d")).not.toBeNull();
    expect(await repository.getSetting("locale")).toBe("ko");
  });

  it("announces a write only after it is stored", async () => {
    const seen: number[] = [];
    store.setWriteListener(() => seen.push(sqlite.prepare("select count(*) as n from outbox").get()!.n as number));
    await repository.saveDiaper(diaper("a"));
    await repository.softDeleteDiaper("a", AT);
    expect(seen).toEqual([1, 1]);
  });

  it("gives overlapping first reads the same household id", async () => {
    const [first, second] = await Promise.all([repository.getHouseholdId(), repository.getHouseholdId()]);
    expect(first).toBe(second);
  });
});

describe("reading the log", () => {
  it("pages activity of every kind, newest first", async () => {
    const at = (minute: number) => `2026-12-01T08:0${minute}:00.000Z`;
    await repository.saveDiaper({ ...diaper("d"), at: at(1) });
    await repository.saveSleep({ ...sleep("s"), startedAt: at(2), endedAt: at(3) });
    await repository.saveDiaper({ ...diaper("e"), at: at(3) });
    const first = await repository.listActivityPage("b", 2, 0);
    expect(first.rows.map((item) => item.kind)).toEqual(["diaper", "sleep"]);
    expect(first.hasMore).toBe(true);
    expect((await repository.listActivityPage("b", 2, 2)).rows).toMatchObject([{ kind: "diaper", diaper: { id: "d" } }]);
  });

  it("adds up a day's sleep and changes", async () => {
    // Local noon, so the test does not depend on the machine's time zone.
    const local = (hour: number) => new Date(2026, 11, 1, hour).toISOString();
    await repository.saveSleep({ ...sleep("s"), startedAt: local(10), endedAt: local(12) });
    await repository.saveSleep({ ...sleep("t"), startedAt: local(13), endedAt: local(14) });
    await repository.saveDiaper({ ...diaper("d"), kind: "both", at: local(12) });
    const day = "2026-12-01";
    const [hours] = await repository.dailySleepHours("b", day, day, local(20));
    expect(hours!.hours).toBeCloseTo(3);
    expect(await repository.dailyChangeCounts("b", day, day)).toEqual([{ date: day, wet: 1, poop: 1 }]);
    const stats = await repository.activityStats("b", day, day, local(20));
    expect(stats).toMatchObject({ changeCount: 1, sleepDays: 1 });
    expect(stats.avgAwakeMin).toBeCloseTo(60);
    expect(stats.longestSleepHours).toBeCloseTo(2);
  });
});
