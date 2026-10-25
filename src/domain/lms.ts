/**
 * LMS z-score math for a growth standard.
 *
 *   Z = ((X / M)^L − 1) / (L · S)    when L ≠ 0
 *   Z = ln(X / M) / S                 when L = 0
 *
 *   X = M · (1 + L · S · Z)^(1/L)    when L ≠ 0
 *   X = M · exp(S · Z)               when L = 0
 *
 * This is this app's implementation. It does not use WHO Anthro code.
 * Beyond ±3 SD the plain formula is still used; WHO's extended-tail
 * adjustment is intentionally not applied.
 */

export type Lms = {
  l: number;
  m: number;
  s: number;
};

/**
 * Standard normal quantiles for the chart bands.
 * Acklam's inverse-normal approximation, checked in tests against Φ(z).
 */
export const PERCENTILE_Z = {
  p3: -1.8807936060361308,
  p15: -1.036433390655823,
  p50: 0,
  p85: 1.036433390655823,
  p97: 1.8807936060361308,
} as const;

const L_EPSILON = 1e-9;

export function zScore(lms: Lms, measurement: number): number {
  if (!(measurement > 0)) throw new Error("measurement must be positive");
  const { l, m, s } = lms;
  if (!(m > 0) || !(s > 0)) throw new Error("invalid LMS parameters");
  if (Math.abs(l) < L_EPSILON) return Math.log(measurement / m) / s;
  return (Math.pow(measurement / m, l) - 1) / (l * s);
}

/** Measurement X at a given z. Returns NaN when the Box-Cox base is not positive. */
export function valueAtZ(lms: Lms, z: number): number {
  const { l, m, s } = lms;
  if (!(m > 0) || !(s > 0)) throw new Error("invalid LMS parameters");
  if (Math.abs(l) < L_EPSILON) return m * Math.exp(s * z);
  const base = 1 + l * s * z;
  if (base <= 0) return Number.NaN;
  return m * Math.pow(base, 1 / l);
}

/**
 * Standard normal CDF via the Abramowitz and Stegun 7.1.26 erf approximation.
 * Accurate to about 1.5e-7, which is enough for a displayed percentile.
 */
export function normalCdf(z: number): number {
  const sign = z < 0 ? -1 : 1;
  const x = Math.abs(z) / Math.SQRT2;
  const a1 = 0.254829592;
  const a2 = -0.284496736;
  const a3 = 1.421413741;
  const a4 = -1.453152027;
  const a5 = 1.061405429;
  const p = 0.3275911;
  const t = 1 / (1 + p * x);
  const y =
    1 - ((((a5 * t + a4) * t + a3) * t + a2) * t + a1) * t * Math.exp(-x * x);
  return 0.5 * (1 + sign * y);
}

/** Percentile on a 0–100 scale. */
export function percentileFromZ(z: number): number {
  return normalCdf(z) * 100;
}

export type PercentileDescription =
  | { kind: "below3" }
  | { kind: "above97" }
  | { kind: "value"; percentile: number };

/**
 * Integer percentile, or a capped label past ±3 SD.
 * The cap follows the product rule: past ±3 SD show "<3rd" or ">97th"
 * and skip WHO's extended-tail adjustment.
 */
export function describePercentile(z: number): PercentileDescription {
  if (!Number.isFinite(z)) throw new Error("z must be finite");
  if (z < -3) return { kind: "below3" };
  if (z > 3) return { kind: "above97" };
  return { kind: "value", percentile: percentileFromZ(z) };
}

export type LmsTable = {
  l: readonly number[];
  m: readonly number[];
  s: readonly number[];
};

/** LMS row for a completed age in days. Null when the age is outside the table. */
export function lmsForAge(table: LmsTable, ageDays: number): Lms | null {
  if (!Number.isInteger(ageDays) || ageDays < 0 || ageDays >= table.l.length) {
    return null;
  }
  const l = table.l[ageDays];
  const m = table.m[ageDays];
  const s = table.s[ageDays];
  if (l === undefined || m === undefined || s === undefined) return null;
  return { l, m, s };
}
