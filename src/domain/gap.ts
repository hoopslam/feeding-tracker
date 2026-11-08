import { translate, type Locale } from "@/i18n";

/** Short gap such as `2h 15m` / `2시간 15분`. Negative or invalid gaps are hidden. */
export function sincePreviousLabel(
  locale: Locale,
  kind: "feed" | "change",
  previousAt: string | null,
  at: string,
): string | null {
  if (!previousAt) return null;
  const ms = Date.parse(at) - Date.parse(previousAt);
  if (!Number.isFinite(ms) || ms < 0) return null;
  const gap = formatGap(ms, locale);
  return translate(locale, kind === "feed" ? "gapSinceFeed" : "gapSinceChange", { gap });
}

function formatGap(ms: number, locale: Locale): string {
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (locale === "ko") {
    if (hours > 0 && rest > 0) return `${hours}시간 ${rest}분`;
    if (hours > 0) return `${hours}시간`;
    return `${rest}분`;
  }
  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`;
  if (hours > 0) return `${hours}h`;
  return `${rest}m`;
}
