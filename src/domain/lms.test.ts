import { describe, expect, it } from "vitest";

import {
  PERCENTILE_Z,
  describePercentile,
  lmsForAge,
  normalCdf,
  percentileFromZ,
  valueAtZ,
  zScore,
  type Lms,
} from "@/domain/lms";
import { weightForAgeLms } from "@/domain/who";

/**
 * Published WHO weight-for-age rows (expanded z-score tables).
 * SD columns are kilograms, rounded to 3 decimals in the workbook.
 * SD4 is listed only to show that WHO's extended tail differs from the plain LMS formula.
 */
const PUBLISHED = {
  male: {
    0: { l: 0.3487, m: 3.3464, s: 0.14602, sd3neg: 2.08, sd2neg: 2.459, sd1: 3.859, sd3: 5.031, sd4: 5.642 },
    30: { l: 0.2303, m: 4.4525, s: 0.13413, sd2neg: 3.376, sd0: 4.452, sd2: 5.776 },
    60: { l: 0.1978, m: 5.5407, s: 0.12409, sd1neg: 4.887, sd3: 7.935 },
    365: { l: 0.0645, m: 9.646, s: 0.10925, sd3neg: 6.926, sd1: 10.755, sd3: 13.341 },
  },
  female: {
    0: { l: 0.3809, m: 3.2322, s: 0.14171, sd2neg: 2.395, sd2: 4.23 },
    30: { l: 0.1727, m: 4.1716, s: 0.13738, sd0: 4.172 },
    60: { l: 0.098, m: 5.1049, s: 0.13015, sd2: 6.601 },
    365: { l: -0.2022, m: 8.9462, s: 0.12267, sd1neg: 7.925, sd3: 13.114 },
  },
} as const;

describe("normal cdf", () => {
  it("is 50% at zero and matches the chart-band quantiles", () => {
    expect(normalCdf(0)).toBeCloseTo(0.5, 8);
    expect(percentileFromZ(0)).toBeCloseTo(50, 6);
    expect(normalCdf(PERCENTILE_Z.p3)).toBeCloseTo(0.03, 5);
    expect(normalCdf(PERCENTILE_Z.p15)).toBeCloseTo(0.15, 5);
    expect(normalCdf(PERCENTILE_Z.p85)).toBeCloseTo(0.85, 5);
    expect(normalCdf(PERCENTILE_Z.p97)).toBeCloseTo(0.97, 5);
  });
});

describe("LMS formula", () => {
  it("returns z = 0 at the median and round-trips a z-score", () => {
    const lms: Lms = { l: 0.3487, m: 3.3464, s: 0.14602 };
    expect(zScore(lms, lms.m)).toBeCloseTo(0, 10);
    expect(valueAtZ(lms, 0)).toBeCloseTo(lms.m, 10);
    for (const z of [-2, -1, 1, 2]) {
      expect(zScore(lms, valueAtZ(lms, z))).toBeCloseTo(z, 8);
    }
  });

  it("uses the log form when L is 0", () => {
    const lms: Lms = { l: 0, m: 5, s: 0.1 };
    expect(zScore(lms, 5)).toBeCloseTo(0, 10);
    expect(valueAtZ(lms, 1)).toBeCloseTo(5 * Math.exp(0.1), 10);
    expect(zScore(lms, valueAtZ(lms, -1.5))).toBeCloseTo(-1.5, 8);
  });

  it("handles a negative L from the girls table", () => {
    const lms = weightForAgeLms("female", 365);
    expect(lms?.l).toBeLessThan(0);
    if (!lms) throw new Error("missing LMS");
    expect(zScore(lms, valueAtZ(lms, 1))).toBeCloseTo(1, 6);
  });

  it("caps the displayed percentile outside ±3 SD", () => {
    expect(describePercentile(-3.2)).toEqual({ kind: "below3" });
    expect(describePercentile(3.2)).toEqual({ kind: "above97" });
    const middle = describePercentile(0);
    expect(middle.kind).toBe("value");
    if (middle.kind === "value") expect(middle.percentile).toBeCloseTo(50, 5);
  });
});

describe("bundled WHO weight-for-age tables", () => {
  it("matches published L, M, S at days 0, 30, 60 and 365", () => {
    for (const sex of ["male", "female"] as const) {
      for (const day of [0, 30, 60, 365] as const) {
        const row = weightForAgeLms(sex, day);
        const published = PUBLISHED[sex][day];
        expect(row).not.toBeNull();
        expect(row?.l).toBeCloseTo(published.l, 6);
        expect(row?.m).toBeCloseTo(published.m, 6);
        expect(row?.s).toBeCloseTo(published.s, 6);
      }
    }
  });

  it("reproduces published SD columns for z between −3 and 3", () => {
    const checks: { sex: "male" | "female"; day: number; z: number; kg: number }[] = [
      { sex: "male", day: 0, z: -3, kg: PUBLISHED.male[0].sd3neg },
      { sex: "male", day: 0, z: -2, kg: PUBLISHED.male[0].sd2neg },
      { sex: "male", day: 0, z: 1, kg: PUBLISHED.male[0].sd1 },
      { sex: "male", day: 0, z: 3, kg: PUBLISHED.male[0].sd3 },
      { sex: "male", day: 30, z: -2, kg: PUBLISHED.male[30].sd2neg },
      { sex: "male", day: 30, z: 0, kg: PUBLISHED.male[30].sd0 },
      { sex: "male", day: 30, z: 2, kg: PUBLISHED.male[30].sd2 },
      { sex: "male", day: 60, z: -1, kg: PUBLISHED.male[60].sd1neg },
      { sex: "male", day: 60, z: 3, kg: PUBLISHED.male[60].sd3 },
      { sex: "male", day: 365, z: -3, kg: PUBLISHED.male[365].sd3neg },
      { sex: "male", day: 365, z: 1, kg: PUBLISHED.male[365].sd1 },
      { sex: "male", day: 365, z: 3, kg: PUBLISHED.male[365].sd3 },
      { sex: "female", day: 0, z: -2, kg: PUBLISHED.female[0].sd2neg },
      { sex: "female", day: 0, z: 2, kg: PUBLISHED.female[0].sd2 },
      { sex: "female", day: 365, z: -1, kg: PUBLISHED.female[365].sd1neg },
      { sex: "female", day: 365, z: 3, kg: PUBLISHED.female[365].sd3 },
    ];
    for (const check of checks) {
      const lms = weightForAgeLms(check.sex, check.day);
      if (!lms) throw new Error("missing LMS");
      // The workbook rounds kilograms to 3 decimals, so ±0.001 kg is the table's own precision.
      expect(valueAtZ(lms, check.z)).toBeCloseTo(check.kg, 3);
    }
  });

  it("does not apply WHO's extended-tail adjustment at ±4 SD", () => {
    const lms = weightForAgeLms("male", 0);
    if (!lms) throw new Error("missing LMS");
    const plain = valueAtZ(lms, 4);
    expect(Math.abs(plain - PUBLISHED.male[0].sd4)).toBeGreaterThan(0.01);
  });

  it("has no row past day 730", () => {
    expect(weightForAgeLms("male", 730)?.m).toBeGreaterThan(0);
    expect(weightForAgeLms("male", 731)).toBeNull();
    expect(weightForAgeLms("female", -1)).toBeNull();
    expect(lmsForAge({ l: [1], m: [2], s: [0.1] }, 0)).toEqual({ l: 1, m: 2, s: 0.1 });
  });
});
