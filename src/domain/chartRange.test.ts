import { expect, it } from "vitest";

import { axisTicks, chartDays, shiftMonth } from "@/domain/chartRange";

const BORN = "2026-01-10";

it("shows the last seven full days, and thirty days including today", () => {
  const week = chartDays("7", "2026-03", "2026-03-20", BORN);
  expect([week.length, week[0], week[6]]).toEqual([7, "2026-03-13", "2026-03-19"]);
  const month = chartDays("30", "2026-03", "2026-03-20", BORN);
  expect([month.length, month[29]]).toEqual([30, "2026-03-20"]);
});

it("cuts a month off at birth and at today", () => {
  expect(chartDays("month", "2026-01", "2026-03-20", BORN)[0]).toBe(BORN);
  expect(chartDays("month", "2026-02", "2026-03-20", BORN)).toHaveLength(28);
  expect(chartDays("month", "2026-03", "2026-03-20", BORN)).toHaveLength(20);
  expect(chartDays("7", "2026-01", BORN, BORN)).toEqual([]);
});

it("moves months across a year", () => {
  expect(shiftMonth("2026-01", -1)).toBe("2025-12");
  expect(shiftMonth("2025-12", 1)).toBe("2026-01");
});

it("keeps axes readable for empty, small, and large values", () => {
  const steps = [1, 2, 5, 10, 20];
  expect(axisTicks(0, steps)).toEqual([0, 1, 2]);
  expect(axisTicks(9, steps)).toEqual([0, 2, 4, 6, 8, 10]);
  expect(axisTicks(400, steps).at(-1)).toBe(400);
});
