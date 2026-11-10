import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import type { ActivityStats } from "@/data/repository";
import { getRepository } from "@/data/sqliteRepository";
import { addDays, calendarDaysBetween, todayDateKey } from "@/domain/dates";
import type { WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatAge } from "@/i18n/format";
import { useColors } from "@/ui/theme";
import { Card } from "@/ui/ui";

export function StatsCard({
  locale,
  babyId,
  birthDate,
  birthWeightG,
  weights,
  weightUnit,
  refreshKey,
  now,
}: {
  locale: Locale;
  babyId: string;
  birthDate: string;
  birthWeightG: number;
  weights: readonly { measuredOn: string; weightG: number }[];
  weightUnit: WeightUnit;
  refreshKey: string;
  now: number;
}) {
  const colors = useColors();
  const [stats, setStats] = useState<ActivityStats | null>(null);
  const minute = Math.floor(now / 60_000);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(locale, key, vars);
  const today = todayDateKey(new Date(minute * 60_000));
  const ageDays = Math.max(0, calendarDaysBetween(birthDate, today));
  const latest = [...weights].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn)).at(-1);
  const weightG = latest?.weightG ?? birthWeightG;
  const gainG = latest ? latest.weightG - birthWeightG : null;
  const start = addDays(today, -6) < birthDate ? birthDate : addDays(today, -6);
  const daySpan = Math.max(1, calendarDaysBetween(start, today) + 1);

  useEffect(() => {
    let cancelled = false;
    void getRepository().then(async (repository) => {
      const next = await repository.activityStats(babyId, start, today, new Date(minute * 60_000).toISOString());
      if (!cancelled) setStats(next);
    });
    return () => {
      cancelled = true;
    };
  }, [babyId, minute, refreshKey, start, today]);

  const lines: { label: string; value: string }[] = [
    { label: t("statsAge"), value: formatAge(ageDays, locale) },
    { label: t("statsWeight"), value: formatStatWeight(weightG, weightUnit) },
  ];
  if (gainG != null) lines.push({ label: t("statsGain"), value: signedStatWeight(gainG, weightUnit) });

  const recent: { label: string; value: string }[] = [];
  if (stats) {
    if (stats.feedGapMin != null) recent.push({ label: t("statsFeedGap"), value: formatGap(stats.feedGapMin, locale) });
    if (stats.feedCount > 0) recent.push({ label: t("statsFeedsPerDay"), value: perDay(stats.feedCount, daySpan) });
    if (stats.bottleMl > 0) recent.push({ label: t("statsBottlePerDay"), value: `${perDay(stats.bottleMl, daySpan)} ml` });
    if (stats.sleepGapMin != null) recent.push({ label: t("statsSleepGap"), value: formatGap(stats.sleepGapMin, locale) });
    if (stats.sleepHours > 0) recent.push({ label: t("statsSleepPerDay"), value: hoursLabel(stats.sleepHours / daySpan, locale) });
    if (stats.longestSleepHours != null && stats.longestSleepHours > 0) {
      recent.push({ label: t("statsLongest"), value: hoursLabel(stats.longestSleepHours, locale) });
    }
    if (stats.changeCount > 0) recent.push({ label: t("statsChangesPerDay"), value: perDay(stats.changeCount, daySpan) });
  }

  const since: string[] = [];
  if (stats) {
    if (stats.totalFeeds > 0) since.push(t("statsFeeds", { count: stats.totalFeeds }));
    if (stats.totalBottleMl > 0) since.push(t("statsBottleMl", { ml: Math.round(stats.totalBottleMl) }));
    if (stats.totalChanges > 0) since.push(t("statsChanges", { count: stats.totalChanges }));
    if (stats.totalSleepHours > 0) since.push(t("statsSleepHours", { hours: trimNumber(stats.totalSleepHours) }));
  }

  return (
    <Card>
      <Text style={[styles.title, { color: colors.ink }]}>{t("statsTitle")}</Text>
      {lines.map((line) => (
        <Fact key={line.label} label={line.label} value={line.value} />
      ))}
      {recent.length > 0 ? <Text style={[styles.section, { color: colors.ink }]}>{t("statsLast7")}</Text> : null}
      {recent.map((line) => (
        <Fact key={line.label} label={line.label} value={line.value} />
      ))}
      {since.length > 0 ? <Text style={[styles.section, { color: colors.ink }]}>{t("statsSinceBirth")}</Text> : null}
      {since.map((line) => (
        <Text key={line} style={{ color: colors.ink }}>
          {line}
        </Text>
      ))}
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  const colors = useColors();
  return (
    <Text style={{ color: colors.ink }}>
      {label}: {value}
    </Text>
  );
}

function perDay(total: number, days: number): string {
  return trimNumber(total / days);
}

function trimNumber(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

function formatGap(minutes: number, locale: Locale): string {
  const whole = Math.max(0, Math.round(minutes));
  const hours = Math.floor(whole / 60);
  const rest = whole % 60;
  if (locale === "ko") {
    if (hours > 0 && rest > 0) return `${hours}시간 ${rest}분`;
    if (hours > 0) return `${hours}시간`;
    return `${rest}분`;
  }
  if (hours > 0 && rest > 0) return `${hours}h ${rest}m`;
  if (hours > 0) return `${hours}h`;
  return `${rest}m`;
}

function hoursLabel(hours: number, locale: Locale): string {
  return locale === "ko" ? `${trimNumber(hours)}시간` : `${trimNumber(hours)} h`;
}

function formatStatWeight(grams: number, unit: WeightUnit): string {
  if (unit === "lbs") return poundsAndOunces(grams);
  return `${Math.round(grams)} g`;
}

function signedStatWeight(grams: number, unit: WeightUnit): string {
  const sign = grams > 0 ? "+" : grams < 0 ? "−" : "";
  return `${sign}${formatStatWeight(Math.abs(grams), unit)}`;
}

function poundsAndOunces(grams: number): string {
  const totalOz = Math.round(grams / 28.349523125);
  const pounds = Math.floor(totalOz / 16);
  const ounces = totalOz - pounds * 16;
  return `${pounds} lb ${ounces} oz`;
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "800" },
  section: { fontSize: 16, fontWeight: "800", marginTop: 8 },
});
