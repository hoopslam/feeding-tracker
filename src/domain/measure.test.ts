import { describe, expect, it } from "vitest";

import {
  formatHeight,
  formatHeightInput,
  formatWeight,
  formatWeightChange,
  formatWeightInput,
  latestMeasurement,
  parseHeightToCm,
  parseWeightToGrams,
} from "@/domain/measure";

describe("weight", () => {
  it("reads both units and a decimal comma", () => {
    expect(parseWeightToGrams("5,4", "kg")).toBe(5400);
    expect(parseWeightToGrams("11.9", "lbs")).toBe(5398);
    expect(["", "0", "-3", "abc", "99"].map((text) => parseWeightToGrams(text, "kg"))).toEqual([null, null, null, null, null]);
  });

  it("formats values, inputs, and signed changes", () => {
    expect(formatWeight(5400, "kg")).toBe("5.40 kg");
    expect(formatWeightInput(5400, "kg")).toBe("5.4");
    expect(formatWeightInput(10_000, "kg")).toBe("10");
    expect(formatWeightChange(-200, "kg")).toBe("−0.20 kg");
  });
});

describe("height", () => {
  it("reads and formats both units", () => {
    expect(parseHeightToCm("20", "lbs")).toBe(50.8);
    expect(parseHeightToCm("19", "kg")).toBeNull();
    expect(formatHeight(50.8, "lbs")).toBe("20.0 in");
    expect(formatHeightInput(60, "kg")).toBe("60");
  });
});

it("orders same-day measurements by when they were logged", () => {
  const morning = { measuredOn: "2026-11-01", createdAt: "2026-11-01T01:00:00.000Z" };
  const evening = { measuredOn: "2026-11-01", createdAt: "2026-11-01T09:00:00.000Z" };
  expect(latestMeasurement([evening, morning])).toBe(evening);
  expect(latestMeasurement([])).toBeNull();
});
