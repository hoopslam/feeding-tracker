import type { WeightUnit } from "@/domain/types";

/** Accepts `5400`, `5.4`, and a decimal comma (`5,4`). Stores integer grams. */
export function parseWeightToGrams(text: string, unit: WeightUnit): number | null {
  const normalized = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  const grams = unit === "kg" ? Math.round(value * 1000) : Math.round(value);
  if (grams < 300 || grams > 30_000) return null;
  return grams;
}

export function formatWeightInput(grams: number, unit: WeightUnit): string {
  if (unit === "kg") {
    const kilograms = grams / 1000;
    if (Number.isInteger(kilograms)) return String(kilograms);
    return kilograms.toFixed(3).replace(/0+$/, "").replace(/\.$/, "");
  }
  return String(grams);
}

export function formatWeight(grams: number, unit: WeightUnit): string {
  if (unit === "kg") return `${(grams / 1000).toFixed(2)} kg`;
  return `${grams} g`;
}
