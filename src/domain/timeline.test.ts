import { describe, expect, it } from "vitest";

import { createDiaper } from "@/domain/diapers";
import { startBreastFeed, stopFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { buildTimeline, latestFacts } from "@/domain/timeline";

const at = (day: number, hour: number) => new Date(2026, 10, day, hour).toISOString();
const ids = (id: string, nowIso: string) => ({ id, householdId: "house", babyId: "baby", nowIso });

const log = {
  feeds: [
    stopFeed(startBreastFeed({ ...ids("feed-1", at(9, 22)), side: "left" }), at(9, 23)),
    startBreastFeed({ ...ids("feed-2", at(10, 8)), side: "right" }),
  ],
  diapers: [createDiaper({ ...ids("diaper-1", at(10, 7)), kind: "pee" })],
  sleeps: [{ ...startSleep(ids("sleep-1", at(9, 23))), endedAt: at(10, 6) }],
};

describe("timeline", () => {
  it("merges every kind newest first and marks where a day begins", () => {
    const rows = buildTimeline(log);
    expect(rows.map((row) => row.id)).toEqual(["feed-2", "diaper-1", "sleep-1", "feed-1"]);
    expect(rows.map((row) => row.opensDay)).toEqual([true, false, true, false]);
    expect(rows.every((row) => row.gapMs == null)).toBe(true);
  });

  it("lists one kind with start-to-start gaps", () => {
    const rows = buildTimeline(log, "feed");
    expect(rows.map((row) => row.gapMs)).toEqual([null, 10 * 3_600_000]);
  });

  it("finds the latest finished feed and sleep, not the running one", () => {
    const facts = latestFacts(log);
    expect([facts.feed?.id, facts.diaper?.id, facts.sleep?.id]).toEqual(["feed-1", "diaper-1", "sleep-1"]);
  });
});
