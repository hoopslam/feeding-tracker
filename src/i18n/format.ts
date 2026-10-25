import { parseIsoDate } from "@/domain/dates";
import type { PercentileDescription } from "@/domain/lms";
import type { VelocityReference } from "@/domain/who";
import type { Sex, WeightUnit } from "@/domain/types";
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

const WINDOW_LABEL: Record<string, { ko: string; en: string }> = {
  "0-7": { ko: "0–7일", en: "days 0–7" },
  "7-14": { ko: "7–14일", en: "days 7–14" },
  "14-28": { ko: "14–28일", en: "days 14–28" },
  "28-42": { ko: "28–42일", en: "days 28–42" },
  "42-60": { ko: "42–60일", en: "days 42–60" },
  "0-4w": { ko: "0–4주", en: "0–4 weeks" },
  "4w-2m": { ko: "4주–2개월", en: "4 weeks–2 months" },
  "2-3m": { ko: "2–3개월", en: "2–3 months" },
  "3-4m": { ko: "3–4개월", en: "3–4 months" },
  "4-5m": { ko: "4–5개월", en: "4–5 months" },
  "5-6m": { ko: "5–6개월", en: "5–6 months" },
  "6-7m": { ko: "6–7개월", en: "6–7 months" },
  "7-8m": { ko: "7–8개월", en: "7–8 months" },
  "8-9m": { ko: "8–9개월", en: "8–9 months" },
  "9-10m": { ko: "9–10개월", en: "9–10 months" },
  "10-11m": { ko: "10–11개월", en: "10–11 months" },
  "11-12m": { ko: "11–12개월", en: "11–12 months" },
};

function oneDecimal(value: number): string {
  return (Math.round(value * 10) / 10).toString();
}

export function monthWindowLabel(locale: Locale, id: string): string {
  return WINDOW_LABEL[id]?.[locale] ?? id;
}

export function velocityCopy(locale: Locale, sex: Sex, reference: VelocityReference): string {
  const sexLabel = translate(locale, sex === "male" ? "boy" : "girl");
  const windowLabel = WINDOW_LABEL[reference.windowId]?.[locale] ?? reference.windowId;
  const median = oneDecimal(reference.median);
  const perDay = translate(locale, "perDay");
  if (reference.source === "who-0-60") {
    const group =
      reference.group === "all"
        ? translate(locale, "allBirthWeights")
        : `${reference.group} g`;
    const low =
      reference.low == null
        ? ""
        : locale === "ko"
          ? ` ${translate(locale, "p25")} ${oneDecimal(reference.low)} ${perDay}.`
          : ` ${translate(locale, "p25")} ${oneDecimal(reference.low)} ${perDay}.`;
    const sentence =
      locale === "ko"
        ? `WHO ${sexLabel}, 출생체중 ${group}, ${windowLabel}: ${translate(locale, "median")} ${median} ${perDay}.${low} ${translate(locale, "noUpper")}`
        : `WHO ${sexLabel}, birth weight ${group}, ${windowLabel}: ${translate(locale, "median")} ${median} ${perDay}.${low} ${translate(locale, "noUpper")}`;
    return reference.usedAllBirthWeights
      ? `${sentence} ${translate(locale, "velocityAllNote")}`
      : sentence;
  }
  const low = reference.low == null ? "—" : oneDecimal(reference.low);
  const high = reference.high == null ? "—" : oneDecimal(reference.high);
  return locale === "ko"
    ? `WHO ${sexLabel}, ${windowLabel}: ${translate(locale, "median")} ${median} ${perDay}. ${translate(locale, "sdLow")} ${low} ${perDay}, ${translate(locale, "sdHigh")} ${high} ${perDay}.`
    : `WHO ${sexLabel}, ${windowLabel}: ${translate(locale, "median")} ${median} ${perDay}. ${translate(locale, "sdLow")} ${low} ${perDay}, ${translate(locale, "sdHigh")} ${high} ${perDay}.`;
}

export function weightUnitLabel(unit: WeightUnit, locale: Locale): string {
  return translate(locale, unit === "kg" ? "kilograms" : "grams");
}
