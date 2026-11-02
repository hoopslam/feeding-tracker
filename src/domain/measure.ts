import type { WeightUnit } from "@/domain/types";

/** Accepts `5400`, `5.4`, and a decimal comma (`5,4`). Stores integer grams. */
export function parseWeightToGrams(text: string, unit: WeightUnit): number | null {
  const normalized = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  if (!Number.isFinite(value) || value <= 0) return null;
  const grams = unit === "lbs" ? Math.round(value * 453.59237) : Math.round(value * 1000);
  if (grams < 300 || grams > 30_000) return null;
  return grams;
}

export function formatWeightInput(grams: number, unit: WeightUnit): string {
  const value = unit === "lbs" ? grams / 453.59237 : grams / 1000;
  if (Number.isInteger(value)) return String(value);
  const digits = unit === "lbs" ? 2 : 3;
  return value.toFixed(digits).replace(/0+$/, "").replace(/\.$/, "");
}

export function formatWeight(grams: number, unit: WeightUnit): string {
  if (unit === "lbs") return `${(grams / 453.59237).toFixed(2)} lb`;
  return `${(grams / 1000).toFixed(2)} kg`;
}
