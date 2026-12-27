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

/** Last age the bundled tables cover. */
export const WHO_MAX_DAY = 730;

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
