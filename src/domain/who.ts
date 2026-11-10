import velocity060 from "@/data/who/velocity-0-60.json";
import velocity1mo from "@/data/who/velocity-1mo.json";
import lhfaFemale from "@/data/who/lhfa-female.json";
import lhfaMale from "@/data/who/lhfa-male.json";
import wfaFemale from "@/data/who/wfa-female.json";
import wfaMale from "@/data/who/wfa-male.json";
import { lmsForAge, type Lms, type LmsTable } from "@/domain/lms";
import type { Sex } from "@/domain/types";

/**
 * Bundled WHO Child Growth Standards, days 0–730.
 * See src/data/who/NOTICE.md. Calculations live in `lms.ts`, not in WHO software.
 */

const TABLES: Record<Sex, LmsTable> = {
  male: wfaMale,
  female: wfaFemale,
};

export const WFA_MIN_DAY = 0;
export const WFA_MAX_DAY = 730;

export function weightForAgeLms(sex: Sex, ageDays: number): Lms | null {
  return lmsForAge(TABLES[sex], ageDays);
}

const LENGTH_TABLES: Record<Sex, LmsTable> = {
  male: lhfaMale as LmsTable,
  female: lhfaFemale as LmsTable,
};

/** WHO length-for-age, months 0–24 interpolated to days 0–730. Values are centimeters. */
export function lengthForAgeLms(sex: Sex, ageDays: number): Lms | null {
  return lmsForAge(LENGTH_TABLES[sex], ageDays);
}

export type MonthlyGainWindow = {
  id: string;
  startDay: number;
  endDay: number;
  /** Published 1-month increment columns, divided by the window length. */
  medianGPerDay: number;
  lowGPerDay: number;
  highGPerDay: number;
};

/** WHO 1-month weight-increment windows, as g/day. The centile columns are used, not an LMS of M. */
export function monthlyGainWindows(sex: Sex): MonthlyGainWindow[] {
  return velocity1mo.intervals.map((window) => {
    const days = window.endDay - window.startDay;
    const row = sex === "male" ? window.male : window.female;
    return {
      id: window.id,
      startDay: window.startDay,
      endDay: window.endDay,
      medianGPerDay: row.median / days,
      lowGPerDay: row.sd1neg / days,
      highGPerDay: row.sd1 / days,
    };
  });
}

export type BirthWeightGroup =
  | "2000-2500"
  | "2500-3000"
  | "3000-3500"
  | "3500-4000"
  | "4000+";

/** WHO birth-to-60-day groups. The upper edge belongs to the next group; 4000 g and above is `4000+`. */
export function birthWeightGroup(birthWeightG: number): BirthWeightGroup | null {
  if (birthWeightG < 2000) return null;
  if (birthWeightG < 2500) return "2000-2500";
  if (birthWeightG < 3000) return "2500-3000";
  if (birthWeightG < 3500) return "3000-3500";
  if (birthWeightG < 4000) return "3500-4000";
  return "4000+";
}

export type VelocityReference = {
  source: "who-0-60" | "who-1mo";
  windowId: string;
  /** g/day. */
  median: number;
  /** 25th percentile (0–60 days) or −1 SD (later). Null when WHO did not publish it. */
  low: number | null;
  /** +1 SD g/day. Null for the 0–60 day tables, which have no upper centile. */
  high: number | null;
  group: BirthWeightGroup | "all";
  usedAllBirthWeights: boolean;
};

type EarlyWindow = (typeof velocity060.male)[number];

function earlyWindow(sex: Sex, midpoint: number): EarlyWindow | null {
  const windows = sex === "male" ? velocity060.male : velocity060.female;
  return windows.find((window) => midpoint >= window.startDay && midpoint < window.endDay) ?? null;
}

function monthlyWindow(midpoint: number): (typeof velocity1mo.intervals)[number] | null {
  return (
    velocity1mo.intervals.find(
      (window) => midpoint >= window.startDay && midpoint < window.endDay,
    ) ?? null
  );
}

/**
 * WHO gain reference for the age at the midpoint of a weigh-in gap.
 * Before 60 days this is the empirical g/day table (by birth-weight group).
 * From 60 days through 12 months it is the 1-month increment table, converted to g/day.
 */
export function velocityReference(input: {
  sex: Sex;
  birthWeightG: number;
  fromDay: number;
  toDay: number;
}): VelocityReference | null {
  const midpoint = (input.fromDay + input.toDay) / 2;
  if (midpoint < 60) {
    const window = earlyWindow(input.sex, midpoint);
    if (!window) return null;
    const group = birthWeightGroup(input.birthWeightG);
    const key = group ?? "all";
    const row = window.groups[key];
    return {
      source: "who-0-60",
      windowId: window.id,
      median: row.median,
      low: row.p25,
      high: null,
      group: key,
      usedAllBirthWeights: group == null,
    };
  }
  const window = monthlyWindow(midpoint);
  if (!window) return null;
  const days = window.endDay - window.startDay;
  const row = input.sex === "male" ? window.male : window.female;
  return {
    source: "who-1mo",
    windowId: window.id,
    median: row.median / days,
    low: row.sd1neg / days,
    high: row.sd1 / days,
    group: "all",
    usedAllBirthWeights: false,
  };
}
