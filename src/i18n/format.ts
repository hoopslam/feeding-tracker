import { addDays, parseIsoDate } from "@/domain/dates";
import type { PercentileDescription } from "@/domain/lms";
import { translate, type Locale } from "@/i18n/index";

export function formatAge(days: number, locale: Locale): string {
  const dayLabel = translate(locale, "ageDays", { days });
  if (days < 14) return dayLabel;
  const weeks = Math.floor(days / 7);
  const remainder = days % 7;
  if (locale === "ko") {
    const week = remainder > 0 ? `${weeks}주 ${remainder}일` : `${weeks}주`;
    return `${week} (${dayLabel})`;
  }
  const week = weeks === 1 ? "1 week" : `${weeks} weeks`;
  const extra = remainder === 0 ? "" : remainder === 1 ? " 1 day" : ` ${remainder} days`;
  return `${week}${extra} (${dayLabel})`;
}

/** A length of time in hours and minutes: `2h 10m`, `2시간 10분`. */
export function formatSpan(ms: number, locale: Locale): string {
  const total = Math.max(0, Math.round(ms / 60_000));
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  const [h, m] = locale === "ko" ? ["시간", "분"] : ["h", "m"];
  if (hours === 0) return `${minutes}${m}`;
  return minutes === 0 ? `${hours}${h}` : `${hours}${h} ${minutes}${m}`;
}

/** One decimal at most, without a trailing `.0`. */
export function formatNumber(value: number): string {
  return String(Math.round(value * 10) / 10);
}

export function formatTimer(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const ss = String(seconds).padStart(2, "0");
  if (hours > 0) return `${hours}:${String(minutes).padStart(2, "0")}:${ss}`;
  return `${minutes}:${ss}`;
}

export function formatClock(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleTimeString(locale === "ko" ? "ko-KR" : "en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatDay(date: string, locale: Locale): string {
  return new Date(parseIsoDate(date)).toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** A date with its year, for measurements that can be months apart. */
export function formatDate(date: string, locale: Locale): string {
  return new Date(parseIsoDate(date)).toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

/** The heading over a day's rows. */
export function formatDayHeading(day: string, today: string, locale: Locale): string {
  if (day === today) return translate(locale, "today");
  if (day === addDays(today, -1)) return translate(locale, "yesterday");
  return formatDay(day, locale);
}

/** `Thu 31`, for a row in a week. */
export function formatWeekday(date: string, locale: Locale): string {
  const at = new Date(parseIsoDate(date));
  const weekday = at.toLocaleDateString(locale === "ko" ? "ko-KR" : "en-US", { weekday: "short", timeZone: "UTC" });
  return `${weekday} ${at.getUTCDate()}`;
}

/** An hour of the day from 0 to 23: `6 PM`, `18시`. */
export function formatHour(hour: number, locale: Locale): string {
  return locale === "ko" ? `${hour}시` : `${hour % 12 || 12} ${hour < 12 ? "AM" : "PM"}`;
}

function ordinal(value: number): string {
  const mod100 = value % 100;
  if (mod100 >= 11 && mod100 <= 13) return `${value}th`;
  switch (value % 10) {
    case 1:
      return `${value}st`;
    case 2:
      return `${value}nd`;
    case 3:
      return `${value}rd`;
    default:
      return `${value}th`;
  }
}

export function percentileCopy(locale: Locale, description: PercentileDescription): string {
  if (description.kind === "below3") return translate(locale, "percentileBelow");
  if (description.kind === "above97") return translate(locale, "percentileAbove");
  const rounded = Math.round(description.percentile);
  const label = locale === "ko" ? String(rounded) : ordinal(rounded);
  return translate(locale, "percentileValue", { p: label });
}
