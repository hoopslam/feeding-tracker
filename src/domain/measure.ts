import type { WeightUnit } from "@/domain/types";

/** The unit setting covers both measurements: kg pairs with cm, and lbs with inches. */

const GRAMS_PER_LB = 453.59237;
const CM_PER_IN = 2.54;

/** Accepts a decimal comma (`5,4`). Null when the text is not a positive number. */
function parseDecimal(text: string): number | null {
  const normalized = text.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^\d+(\.\d+)?$/.test(normalized)) return null;
  const value = Number(normalized);
  return value > 0 ? value : null;
}

function trimZeros(text: string): string {
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}

export function parseWeightToGrams(text: string, unit: WeightUnit): number | null {
  const value = parseDecimal(text);
  if (value == null) return null;
  const grams = Math.round(value * (unit === "lbs" ? GRAMS_PER_LB : 1000));
  return grams >= 300 && grams <= 30_000 ? grams : null;
}

export function formatWeightInput(grams: number, unit: WeightUnit): string {
  return trimZeros(unit === "lbs" ? (grams / GRAMS_PER_LB).toFixed(2) : (grams / 1000).toFixed(3));
}

export function formatWeight(grams: number, unit: WeightUnit): string {
  return unit === "lbs" ? `${(grams / GRAMS_PER_LB).toFixed(2)} lb` : `${(grams / 1000).toFixed(2)} kg`;
}

export function formatWeightChange(grams: number, unit: WeightUnit): string {
  const sign = grams > 0 ? "+" : grams < 0 ? "−" : "";
  return `${sign}${formatWeight(Math.abs(grams), unit)}`;
}

/** Grams or centimeters as the number the growth charts plot for this unit. */
export function chartWeight(grams: number, unit: WeightUnit): number {
  return unit === "lbs" ? grams / GRAMS_PER_LB : grams / 1000;
}

export function chartLength(cm: number, unit: WeightUnit): number {
  return unit === "lbs" ? cm / CM_PER_IN : cm;
}

export function parseHeightToCm(text: string, unit: WeightUnit): number | null {
  const value = parseDecimal(text);
  if (value == null) return null;
  const cm = Math.round(value * (unit === "lbs" ? CM_PER_IN : 1) * 10) / 10;
  return cm >= 20 && cm <= 120 ? cm : null;
}

export function formatHeightInput(cm: number, unit: WeightUnit): string {
  return trimZeros(chartLength(cm, unit).toFixed(1));
}

export function formatHeight(cm: number, unit: WeightUnit): string {
  return `${chartLength(cm, unit).toFixed(1)} ${unit === "lbs" ? "in" : "cm"}`;
}

/** Newest measurement. Two on the same date are ordered by when they were logged. */
export function latestMeasurement<T extends { measuredOn: string; createdAt: string }>(rows: readonly T[]): T | null {
  return [...rows].sort(newestMeasurementFirst)[0] ?? null;
}

export function newestMeasurementFirst(
  a: { measuredOn: string; createdAt: string },
  b: { measuredOn: string; createdAt: string },
): number {
  return b.measuredOn.localeCompare(a.measuredOn) || b.createdAt.localeCompare(a.createdAt);
}
