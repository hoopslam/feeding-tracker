import type { ActivityItem } from "@/domain/timeline";
import { bottleDurationMs, endingSide, sideTotalsMs } from "@/domain/feeds";
import type { SessionStart } from "@/domain/session";
import type { Feed } from "@/domain/types";
import type { Locale, Translate } from "@/i18n";
import { formatSpan } from "@/i18n/format";

export function glyphFor(item: ActivityItem): SessionStart | "change" {
  if (item.kind === "diaper") return "change";
  if (item.kind === "sleep" || item.kind === "tummy") return item.kind;
  return item.feed.kind === "bottle" ? "bottle" : (endingSide(item.feed) ?? "left");
}

export function isRunning(item: ActivityItem): boolean {
  if (item.kind === "diaper") return false;
  return (item.kind === "feed" ? item.feed : item.kind === "sleep" ? item.sleep : item.tummy).endedAt == null;
}

export function entryPath(item: ActivityItem): string {
  if (item.kind === "feed") return `/feed/${item.feed.id}`;
  if (item.kind === "diaper") return `/diaper/${item.diaper.id}`;
  if (item.kind === "tummy") return `/tummy/${item.tummy.id}`;
  return `/sleep/${item.sleep.id}`;
}

/** One line for an entry, without a length while it runs, such as `Left 8m · Right 6m` or `120 ml · Formula · 12m`. */
export function describeEntry(item: ActivityItem, locale: Locale, t: Translate): string {
  if (item.kind === "diaper") return t(item.diaper.kind);
  if (item.kind === "sleep" || item.kind === "tummy") {
    const [name, row] = item.kind === "sleep" ? [t("sleep"), item.sleep] : [t("tummyTime"), item.tummy];
    if (row.endedAt == null) return name;
    return `${name} ${formatSpan(Date.parse(row.endedAt) - Date.parse(row.startedAt), locale)}`;
  }
  return item.feed.kind === "bottle" ? describeBottle(item.feed, locale, t) : describeBreastfeed(item.feed, locale, t);
}

function describeBottle(feed: Feed, locale: Locale, t: Translate): string {
  const parts = [`${feed.bottleMl ?? 0} ml`, t(feed.bottleContents === "breast_milk" ? "breastMilk" : "formula")];
  const duration = feed.endedAt == null ? null : bottleDurationMs(feed, 0);
  if (duration != null) parts.push(formatSpan(duration, locale));
  return parts.join(" · ");
}

function describeBreastfeed(feed: Feed, locale: Locale, t: Translate): string {
  if (feed.endedAt == null) return t(endingSide(feed) ?? "left");
  const totals = sideTotalsMs(feed, Date.parse(feed.endedAt));
  const used = [...new Set(feed.segments.map((segment) => segment.side))];
  return used.map((side) => `${t(side)} ${formatSpan(totals[side], locale)}`).join(" · ");
}
