import type { NewRow } from "@/domain/feeds";
import type { Diaper, DiaperKind, PoopColor } from "@/domain/types";

export const POOP_COLORS: readonly PoopColor[] = ["yellow", "green", "brown", "black", "red", "white"];

/** A change logged now. */
export function createDiaper(input: NewRow & { kind: DiaperKind }): Diaper {
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    kind: input.kind,
    at: input.nowIso,
    poopColor: null,
    note: null,
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

/** Red, black, and white are the AAP colors to mention to a pediatrician. */
export function stoolColorAsksPediatrician(color: PoopColor | null): boolean {
  return color === "red" || color === "black" || color === "white";
}
