import { parseIsoDate } from "@/domain/dates";
import type { PercentileDescription } from "@/domain/lms";
import type { WeightUnit } from "@/domain/types";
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

export function formatSince(ms: number, locale: Locale): string {
  const minutes = Math.max(0, Math.floor(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (locale === "ko") {
    if (hours <= 0) return `${rest}분 전`;
    return `${hours}시간 ${rest}분 전`;
  }
  if (hours <= 0) return rest === 1 ? "1 min ago" : `${rest} min ago`;
  return `${hours}h ${rest}m ago`;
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

export function formatMinutes(minutes: number, locale: Locale): string {
  const rounded = Math.round(minutes);
  return translate(locale, "minutesUnit", { count: rounded });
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

export function formatSignedPercent(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  const text = Number.isInteger(rounded) ? rounded.toFixed(0) : rounded.toFixed(1);
  return rounded > 0 ? `+${text}` : text;
}

export function ordinal(value: number): string {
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

export function weightUnitLabel(unit: WeightUnit, locale: Locale): string {
  return translate(locale, unit === "kg" ? "kilograms" : "grams");
}
