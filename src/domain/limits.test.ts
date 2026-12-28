import { expect, it } from "vitest";

import { isOverLimit } from "@/domain/limits";

const HOUR = 3_600_000;

it.each([
  ["feedGap", 12],
  ["changeGap", 12],
  ["awake", 14],
  ["sleep", 14],
] as const)("%s counts up to and including %i hours", (what, hours) => {
  expect(isOverLimit(what, hours * HOUR)).toBe(false);
  expect(isOverLimit(what, hours * HOUR + 1)).toBe(true);
});
