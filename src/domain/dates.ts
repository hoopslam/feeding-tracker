/** Calendar dates are `YYYY-MM-DD`. Instants are ISO-8601 strings. */

const DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isIsoDate(value: string): boolean {
  const match = DATE.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const utc = Date.UTC(year, month - 1, day);
  const check = new Date(utc);
  return (
    check.getUTCFullYear() === year &&
    check.getUTCMonth() === month - 1 &&
    check.getUTCDate() === day
  );
}

export function isIsoTime(value: string): boolean {
  return TIME.test(value);
}

/** UTC midnight for a calendar date. Throws if the date is not real. */
export function parseIsoDate(iso: string): number {
  if (!isIsoDate(iso)) throw new Error(`Invalid date: ${iso}`);
  const match = DATE.exec(iso);
  if (!match) throw new Error(`Invalid date: ${iso}`);
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

/** Whole calendar days from `startDate` to `endDate`. Negative if end is earlier. */
export function calendarDaysBetween(startDate: string, endDate: string): number {
  return Math.round((parseIsoDate(endDate) - parseIsoDate(startDate)) / 86_400_000);
}

/** Adds calendar months, clamping the day when the target month is shorter. */
export function addMonths(iso: string, months: number): string {
  if (!isIsoDate(iso)) throw new Error(`Invalid date: ${iso}`);
  const match = DATE.exec(iso);
  if (!match) throw new Error(`Invalid date: ${iso}`);
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1 + months;
  const day = Number(match[3]);
  const targetYear = year + Math.floor(monthIndex / 12);
  const normalizedMonth = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, normalizedMonth + 1, 0)).getUTCDate();
  const clamped = Math.min(day, lastDay);
  return `${targetYear}-${String(normalizedMonth + 1).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

export function addDays(iso: string, days: number): string {
  const utc = parseIsoDate(iso) + days * 86_400_000;
  const date = new Date(utc);
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Local calendar date for an instant, using the device timezone. */
export function localDateKey(iso: string, now: Date = new Date(iso)): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function todayDateKey(now: Date = new Date()): string {
  return localDateKey(now.toISOString(), now);
}

/**
 * Local midnight inclusive through the next local midnight exclusive, as ISO instants.
 * Home uses this window so today's counts stay in SQL instead of scanning the log.
 */
export function localDayIsoRange(dateKey: string): { startIso: string; endIso: string } {
  if (!isIsoDate(dateKey)) throw new Error(`Invalid date: ${dateKey}`);
  const match = DATE.exec(dateKey);
  if (!match) throw new Error(`Invalid date: ${dateKey}`);
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const start = new Date(year, month - 1, day, 0, 0, 0, 0);
  const end = new Date(year, month - 1, day + 1, 0, 0, 0, 0);
  return { startIso: start.toISOString(), endIso: end.toISOString() };
}

/** Local calendar date of a `Date`, as `YYYY-MM-DD`. */
export function dateKeyFromLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/** Noon on that calendar day, so the picker does not slip across midnight. */
export function localNoonFromDateKey(iso: string): Date {
  const match = DATE.exec(iso);
  if (!match) return new Date();
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
}

/** Combine a local calendar date and `HH:mm` into an ISO instant. */
export function localDateTimeToIso(date: string, time: string): string {
  if (!isIsoDate(date) || !isIsoTime(time)) {
    throw new Error("Invalid date or time");
  }
  const [year, month, day] = date.split("-").map(Number);
  const [hour, minute] = time.split(":").map(Number);
  return new Date(year, month - 1, day, hour, minute, 0, 0).toISOString();
}

export function isoToLocalParts(iso: string): { date: string; time: string } {
  const date = new Date(iso);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  return { date: `${y}-${m}-${d}`, time: `${hh}:${mm}` };
}

export function shiftMinutes(iso: string, minutes: number): string {
  return new Date(Date.parse(iso) + minutes * 60_000).toISOString();
}
