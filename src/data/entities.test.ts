import { describe, expect, it } from "vitest";

import { fromLocal, fromRemote, mergeRows, sameContent, toLocal, toRemoteUpdate } from "@/data/entities";
import type { Diaper, Feed, Sleep } from "@/domain/types";

const T0 = "2026-12-01T08:00:00.000Z";
const T1 = "2026-12-01T08:10:00.000Z";
const T2 = "2026-12-01T08:20:00.000Z";
const T3 = "2026-12-01T08:30:00.000Z";
const shared = {
  id: "id", householdId: "h", babyId: "b", note: null, createdBy: "u", createdAt: T0, updatedAt: T0, deletedAt: null,
};
const breast: Feed = {
  ...shared,
  kind: "breast",
  startedAt: T0,
  endedAt: null,
  segments: [{ side: "left", startedAt: T0, endedAt: null }],
  bottleMl: null,
  bottleContents: null,
};
const bottle: Feed = { ...breast, kind: "bottle", segments: [], bottleMl: 90, bottleContents: "formula" };
const sleep: Sleep = { ...shared, startedAt: T1, endedAt: null };
const diaper: Diaper = { ...shared, kind: "poop", at: T0, poopColor: "brown" };

describe("mergeRows", () => {
  it("combines changes to different fields", () => {
    const merged = mergeRows("feed", bottle, { ...bottle, bottleMl: 120 }, { ...bottle, endedAt: T1, note: "x" });
    expect(merged).toMatchObject({ bottleMl: 120, endedAt: T1, note: "x" });
  });

  it("takes the local value when both sides changed a field, and the server's when only it did", () => {
    const merged = mergeRows("sleep", sleep, { ...sleep, note: "local" }, { ...sleep, note: "server", endedAt: T2 });
    expect(merged).toMatchObject({ note: "local", endedAt: T2 });
  });

  it("lets a delete on either side win", () => {
    const gone = { ...sleep, deletedAt: T2 };
    expect(mergeRows("sleep", sleep, { ...sleep, note: "x" }, gone)).toEqual(gone);
    expect(mergeRows("sleep", sleep, gone, { ...sleep, note: "x" })).toMatchObject({ deletedAt: T2, note: "x" });
  });

  it("keeps a breastfeed's times and segments from the same side", () => {
    const local: Feed = {
      ...breast,
      segments: [
        { side: "left", startedAt: T0, endedAt: T1 },
        { side: "right", startedAt: T1, endedAt: null },
      ],
    };
    const server: Feed = { ...breast, endedAt: T3, segments: [{ side: "left", startedAt: T0, endedAt: T3 }], note: "x" };
    expect(mergeRows("feed", breast, local, server)).toMatchObject({ endedAt: null, segments: local.segments, note: "x" });
  });

  it("does not mix a bottle with a breastfeed", () => {
    const server: Feed = { ...bottle, note: "x" };
    expect(mergeRows("feed", breast, breast, server)).toEqual(server);
    const stopped: Feed = { ...breast, endedAt: T1, segments: [{ side: "left", startedAt: T0, endedAt: T1 }] };
    expect(mergeRows("feed", breast, stopped, server)).toEqual({ ...stopped, note: "x" });
  });

  it("keeps a diaper's kind and color together", () => {
    const server: Diaper = { ...diaper, kind: "pee", poopColor: null };
    expect(mergeRows("diaper", diaper, { ...diaper, poopColor: "green" }, server)).toMatchObject({
      kind: "poop",
      poopColor: "green",
    });
  });

  it("falls back to the local row when the combination would end before it started", () => {
    const merged = mergeRows("sleep", sleep, { ...sleep, endedAt: T2 }, { ...sleep, startedAt: T3, note: "x" });
    expect(merged).toMatchObject({ startedAt: T1, endedAt: T2 });
  });

  it("treats every field as edited here when there is no base", () => {
    expect(mergeRows("sleep", null, { ...sleep, endedAt: T2 }, { ...sleep, note: "x" })).toMatchObject({
      endedAt: T2,
      note: null,
    });
  });
});

describe("column mapping", () => {
  it("survives a round trip through SQLite and Postgres", () => {
    expect(fromLocal("feed", toLocal("feed", breast))).toEqual(breast);
    const columns = {
      ...toRemoteUpdate("feed", breast),
      id: "id", household_id: "h", baby_id: "b", created_by: "u",
      created_at: "2026-12-01T08:00:00+00:00", updated_at: "2026-12-01T08:00:00.000456+00:00",
    };
    expect(fromRemote("feed", columns)).toEqual(breast);
  });

  it("reads Postgres dates and times in the app's format", () => {
    const baby = fromRemote("baby", { birth_date: "2026-10-01", birth_time: "08:30:00", name: "x" });
    expect(baby).toMatchObject({ birthDate: "2026-10-01", birthTime: "08:30" });
    expect(fromRemote("height", { measured_at: "2026-11-01", height_cm: 51 })).toMatchObject({ measuredOn: "2026-11-01" });
  });

  it("drops values that do not belong to the row's kind", () => {
    expect(toRemoteUpdate("feed", { ...breast, bottleMl: 90 })).toMatchObject({ bottle_ml: null });
    expect(toLocal("diaper", { ...diaper, kind: "pee" })).toMatchObject({ poop_color: null });
  });

  it("ignores server stamps when comparing content", () => {
    expect(sameContent("sleep", sleep, { ...sleep, updatedAt: T3, createdBy: null })).toBe(true);
    expect(sameContent("sleep", sleep, { ...sleep, endedAt: T3 })).toBe(false);
  });
});
