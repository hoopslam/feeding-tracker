import { expect, it } from "vitest";

import { localDateTimeToIso } from "@/domain/dates";
import { dayMarks } from "@/domain/dayMarks";
import { createDiaper } from "@/domain/diapers";
import { startBottleFeed } from "@/domain/feeds";
import { startSleep } from "@/domain/sleep";
import { finishedTummy } from "@/domain/tummy";

const at = (date: string, time: string) => localDateTimeToIso(date, time);
const row = (id: string, nowIso: string) => ({ id, householdId: "h", babyId: "b", nowIso });
const NOW = Date.parse(at("2026-03-05", "12:00"));

const night = { ...startSleep(row("night", at("2026-03-03", "18:00"))), endedAt: at("2026-03-04", "06:00") };
const moment = at("2026-03-04", "12:00");
const bottle = { ...startBottleFeed({ ...row("bottle", moment), ml: 90, contents: "formula" }), endedAt: moment };
const wet = createDiaper({ ...row("wet", at("2026-03-04", "18:00")), kind: "pee" });
const play = finishedTummy(row("play", at("2026-03-04", "15:00")), 180);
const log = { feeds: [bottle], sleeps: [night], diapers: [wet], tummies: [play] };

it("splits a night at midnight and keeps a bottle without a length", () => {
  expect(dayMarks(log, "2026-03-03", NOW).sleeps).toEqual([{ id: "night", from: 0.75, to: 1 }]);
  expect(dayMarks(log, "2026-03-04", NOW)).toEqual({
    feeds: [{ id: "bottle", from: 0.5, to: 0.5 }],
    sleeps: [{ id: "night", from: 0, to: 0.25 }],
    tummies: [{ id: "play", from: 0.5, to: 0.625 }],
    changes: [{ id: "wet", at: 0.75, kind: "pee" }],
  });
});

it("draws a running sleep up to now", () => {
  const running = { ...log, sleeps: [startSleep(row("nap", at("2026-03-05", "06:00")))] };
  expect(dayMarks(running, "2026-03-05", NOW).sleeps).toEqual([{ id: "nap", from: 0.25, to: 0.5 }]);
});
