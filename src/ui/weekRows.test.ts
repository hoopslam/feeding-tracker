import { describe, expect, it } from "vitest";

import type { WeekStats } from "@/domain/stats";
import type { Baby, HeightEntry, WeightEntry } from "@/domain/types";
import { translate, type Translate } from "@/i18n";
import { checkupSummary } from "@/ui/checkupSummary";
import { weekRows } from "@/ui/weekRows";

const HOUR = 3_600_000;
const t: Translate = (key, vars) => translate("en", key, vars);
const options = { trackSleep: true, trackTummy: true, locale: "en", t } as const;
const NONE: WeekStats = {
  feedsPerDay: null,
  feedGapMs: null,
  nightStretchMs: null,
  breastMsPerDay: null,
  leftShare: null,
  bottleMlPerDay: null,
  formulaShare: null,
  changesPerDay: null,
  changeGapMs: null,
  sleepMsPerDay: null,
  awakeMsPerDay: null,
  longestSleepMs: null,
  awakeGapMs: null,
  longestAwakeMs: null,
  tummyMsPerDay: null,
  tummiesPerDay: null,
  tummyLengthMs: null,
};

describe("the week in words", () => {
  it("shows the change from the week before, without judging it", () => {
    const rows = weekRows(
      { ...NONE, feedsPerDay: 7.5, feedGapMs: 2.5 * HOUR, bottleMlPerDay: 600, leftShare: 0.55, formulaShare: 0.4 },
      { ...NONE, feedsPerDay: 8, feedGapMs: 2 * HOUR, bottleMlPerDay: 600.2, leftShare: 0.5 },
      { ...options, trackSleep: false },
    );
    expect(rows).toEqual([
      { tab: "feed", label: "Feeds per day", value: "7.5", change: "−0.5" },
      { tab: "feed", label: "Time between feeds", value: "2h 30m", change: "+30m" },
      { tab: "feed", label: "Left / right", value: "55% / 45%", change: "+5 / −5 pts" },
      { tab: "feed", label: "Bottle per day", value: "600 ml", change: "±0 ml" },
      { tab: "feed", label: "Formula / breast milk", value: "40% / 60%", change: null },
    ]);
  });

  it("says when there is too little sleep to average", () => {
    const rows = weekRows({ ...NONE, longestSleepMs: 3 * HOUR }, NONE, options);
    expect(rows).toEqual([
      { tab: "sleep", label: "Sleep per day", value: "Not enough sleep logged", change: null },
      { tab: "sleep", label: "Longest sleep", value: "3h", change: null },
      { tab: "sleep", label: "Awake per day", value: "Not enough sleep logged", change: null },
    ]);
  });

  it("shows tummy time only while it is tracked", () => {
    const week = { ...NONE, tummyMsPerDay: 0.25 * HOUR, tummiesPerDay: 3, tummyLengthMs: HOUR / 12 };
    const only = { ...options, trackSleep: false };
    expect(weekRows(week, NONE, only).map(({ label, value }) => [label, value])).toEqual([
      ["Tummy time per day", "15m"],
      ["Times per day", "3"],
      ["Usual length", "5m"],
    ]);
    expect(weekRows(week, NONE, { ...only, trackTummy: false })).toEqual([]);
  });

  it("leaves sleep out when it is not tracked, and is empty without entries", () => {
    expect(weekRows({ ...NONE, sleepMsPerDay: HOUR }, NONE, { ...options, trackSleep: false })).toEqual([]);
    expect(weekRows(NONE, NONE, options)).toEqual([]);
  });
});

it("writes a checkup summary without the baby's name", () => {
  const stamp = "2026-11-10T12:00:00.000Z";
  const shared = { householdId: "house", createdAt: stamp, updatedAt: stamp, deletedAt: null };
  const baby: Baby = { ...shared, id: "baby", name: "Mina", sex: "female", birthDate: "2026-10-01", birthTime: null, birthWeightG: 3300 };
  const weight: WeightEntry = { ...shared, id: "w", babyId: "baby", measuredOn: "2026-11-10", weightG: 4200, note: null };
  const height: HeightEntry = { ...shared, id: "h", babyId: "baby", measuredOn: "2026-11-09", heightCm: 55, note: null };
  const week = { rows: [{ tab: "feed" as const, label: "Feeds per day", value: "8", change: "+1" }], from: "2026-11-10", to: "2026-11-16" };
  const input = { baby, week, today: "2026-11-17", unit: "kg", locale: "en", t } as const;
  expect(checkupSummary({ ...input, weights: [weight], heights: [height] }).split("\n")).toEqual([
    "Baby Log summary, Nov 17, 2026",
    "",
    "Weight: 4.20 kg (Nov 10, 2026)",
    "Height: 55.0 cm (Nov 9, 2026)",
    "",
    "7 day average (Tue, Nov 10 – Mon, Nov 16)",
    "Feeds per day: 8",
    "",
    "Not medical advice.",
  ]);
  expect(checkupSummary({ ...input, weights: [], heights: [] })).toContain("Birth weight: 3.30 kg (Oct 1, 2026)");
});
