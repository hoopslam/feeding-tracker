import { expect, it } from "vitest";

import { startBreastFeed } from "@/domain/feeds";
import { moodFor, photoFor } from "@/domain/mood";
import { startSleep } from "@/domain/sleep";

const ids = { id: "a", householdId: "house", babyId: "baby", nowIso: "2026-11-10T08:00:00.000Z" };

it("follows what is running", () => {
  expect(moodFor(null)).toBe("happy");
  expect(moodFor({ kind: "feed", row: startBreastFeed({ ...ids, side: "left" }) })).toBe("feeding");
  expect(moodFor({ kind: "sleep", row: startSleep(ids) })).toBe("sleeping");
  expect(moodFor({ kind: "tummy", row: startSleep(ids) })).toBe("tummy");
});

it("uses the photo for the mood, then the everyday one, then none", () => {
  expect(photoFor({ happy: "h", sleeping: "s" }, "sleeping")).toBe("s");
  expect(photoFor({ happy: "h" }, "sleeping")).toBe("h");
  expect(photoFor({ sleeping: "s" }, "happy")).toBeNull();
  expect(photoFor({}, "feeding")).toBeNull();
});
