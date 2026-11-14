import type { Diaper, DiaperKind, PoopColor } from "@/domain/types";

export const POOP_COLORS: readonly PoopColor[] = ["yellow", "green", "brown", "black", "red", "white"];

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

