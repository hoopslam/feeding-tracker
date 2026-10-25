import { addDays, calendarDaysBetween, localDateKey } from "@/domain/dates";
import type { Diaper, DiaperKind, PoopColor } from "@/domain/types";

/** AAP describes 6 or more wet diapers a day by 5 to 7 days of age. */
export const WET_REFERENCE_MIN = 6;
export const WET_REFERENCE_FROM_DAY = 5;

export const POOP_COLORS: readonly PoopColor[] = ["yellow", "green", "brown", "black", "red", "white"];

export type DiaperDay = {
  date: string;
  ageDays: number;
  wet: number;
  poop: number;
  /** Published 6+ figure, present from day 5. Null before that. */
  wetReference: number | null;
};

export function createDiaper(input: {
  id: string;
  householdId: string;
  babyId: string;
  kind: DiaperKind;
  atIso: string;
  nowIso: string;
  poopColor?: PoopColor | null;
  note?: string | null;
  createdAt?: string;
}): Diaper {
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: input.kind,
    at: input.atIso,
    poopColor: input.kind === "pee" ? null : input.poopColor ?? null,
    note: input.note?.trim() ? input.note.trim() : null,
    createdAt: input.createdAt ?? input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

/** Red, black, and white are the AAP colors to mention to a pediatrician. */
export function stoolColorAsksPediatrician(color: PoopColor | null): boolean {
  return color === "red" || color === "black" || color === "white";
}

export function countDiaper(kind: DiaperKind): { wet: number; poop: number } {
  if (kind === "pee") return { wet: 1, poop: 0 };
  if (kind === "poop") return { wet: 0, poop: 1 };
  return { wet: 1, poop: 1 };
}

/** One row per day in the window, including days with no diapers. */
export function dailyDiapers(input: {
  diapers: readonly Diaper[];
  birthDate: string;
  today: string;
  days: number;
}): DiaperDay[] {
  if (input.today < input.birthDate || input.days < 1) return [];
  const start = addDays(input.today, -(input.days - 1));
  const first = start < input.birthDate ? input.birthDate : start;
  const active = input.diapers.filter((row) => row.deletedAt == null);
  const rows: DiaperDay[] = [];
  for (let date = first; date <= input.today; date = addDays(date, 1)) {
    let wet = 0;
    let poop = 0;
    for (const diaper of active) {
      if (localDateKey(diaper.at) !== date) continue;
      const count = countDiaper(diaper.kind);
      wet += count.wet;
      poop += count.poop;
    }
    const ageDays = Math.max(0, calendarDaysBetween(input.birthDate, date));
    rows.push({
      date,
      ageDays,
      wet,
      poop,
      wetReference: ageDays >= WET_REFERENCE_FROM_DAY ? WET_REFERENCE_MIN : null,
    });
  }
  return rows;
}
