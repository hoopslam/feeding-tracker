import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { ActivityStats } from "@/data/repository";
import { getRepository } from "@/data/sqliteRepository";
import { addDays, calendarDaysBetween, todayDateKey } from "@/domain/dates";
import type { WeightUnit } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatAge, formatDay } from "@/i18n/format";
import { formatWeight } from "@/domain/measure";
import { PencilIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { Card, Text } from "@/ui/ui";

export function StatsCard({
  locale,
  babyName,
  babyId,
  birthDate,
  birthWeightG,
  weights,
  heights,
  weightUnit,
  refreshKey,
  now,
  onAddWeight,
  onAddHeight,
  onEditBaby,
}: {
  locale: Locale;
  babyName: string;
  babyId: string;
  birthDate: string;
  birthWeightG: number;
  weights: readonly { measuredOn: string; weightG: number }[];
  heights: readonly { measuredOn: string; heightCm: number }[];
  weightUnit: WeightUnit;
  refreshKey: string;
  now: number;
  onAddWeight: () => void;
  onAddHeight: () => void;
  onEditBaby: () => void;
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
  const latestHeight = [...heights].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn)).at(-1);
  const end = addDays(today, -1);
  const start = addDays(today, -7) < birthDate ? birthDate : addDays(today, -7);

  useEffect(() => {
    let cancelled = false;
    void getRepository().then(async (repository) => {
      const next = await repository.activityStats(babyId, start, end, new Date(minute * 60_000).toISOString());
      if (!cancelled) setStats(next);
    });
    return () => {
      cancelled = true;
    };
  }, [babyId, end, minute, refreshKey, start]);

  const lines: { label: string; value: string; action?: { label: string; onPress: () => void } }[] = [
    { label: t("statsAge"), value: formatAge(ageDays, locale) },
    { label: t("statsWeight"), value: formatStatWeight(weightG, weightUnit), action: { label: t("addWeight"), onPress: onAddWeight } },
  ];
  if (gainG != null) lines.push({ label: t("statsGain"), value: signedStatWeight(gainG, weightUnit) });

  const recent: { label: string; value: string }[] = [];
  if (stats) {
    recent.push(
      { label: t("statsAvgFeedGap"), value: stats.avgFeedGapMin == null ? "—" : formatGap(stats.avgFeedGapMin, locale) },
      { label: t("statsAvgChangeGap"), value: stats.avgChangeGapMin == null ? "—" : formatGap(stats.avgChangeGapMin, locale) },
      { label: t("statsAvgAwake"), value: stats.avgAwakeMin == null ? "—" : formatGap(stats.avgAwakeMin, locale) },
    );
    if (stats.feedGapMin != null) recent.push({ label: t("statsFeedGap"), value: formatGap(stats.feedGapMin, locale) });
    if (stats.feedCount > 0 && stats.feedDays > 0) {
      recent.push({ label: t("statsFeedsPerDay"), value: perDay(stats.feedCount, stats.feedDays) });
    }
    if (stats.bottleMl > 0 && stats.bottleDays > 0) {
      recent.push({ label: t("statsBottlePerDay"), value: `${perDay(stats.bottleMl, stats.bottleDays)} ml` });
    }
    if (stats.sleepGapMin != null) recent.push({ label: t("statsSleepGap"), value: formatGap(stats.sleepGapMin, locale) });
    if (stats.sleepHours > 0 && stats.sleepDays > 0) {
      recent.push({ label: t("statsSleepPerDay"), value: hoursLabel(stats.sleepHours / stats.sleepDays, locale) });
    }
    if (stats.longestSleepHours != null && stats.longestSleepHours > 0) {
      recent.push({ label: t("statsLongest"), value: hoursLabel(stats.longestSleepHours, locale) });
    }
    if (stats.changeCount > 0 && stats.changeDays > 0) {
      recent.push({ label: t("statsChangesPerDay"), value: perDay(stats.changeCount, stats.changeDays) });
    }
  }

  return (
    <Card tone="alt">
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: colors.inkAlt, flex: 1 }]}>{babyName.trim() || t("babyProfile")}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={t("editBaby")} hitSlop={8} onPress={onEditBaby}>
          <PencilIcon color={colors.inkAlt} size={22} />
        </Pressable>
      </View>
      <Text style={{ color: colors.mutedAlt }}>
        {formatDay(birthDate, locale)} · {formatWeight(birthWeightG, weightUnit)}
      </Text>
      {lines.map((line) => (
        <Fact key={line.label} label={line.label} value={line.value} action={line.action} />
      ))}
      <View style={styles.heightRow}>
        <Text style={{ color: colors.inkAlt, flex: 1 }}>
          {t("statsHeight")}: {latestHeight ? formatStatHeight(latestHeight.heightCm, weightUnit) : "—"}
        </Text>
        <Pressable accessibilityRole="button" onPress={onAddHeight} style={[styles.smallAdd, { backgroundColor: colors.growth }]}>
          <Text style={{ color: colors.onAccent, fontWeight: "800" }}>{t("addHeight")}</Text>
        </Pressable>
      </View>
      {recent.length > 0 ? <Text style={[styles.section, { color: colors.inkAlt }]}>{t("statsLast7")}</Text> : null}
      {recent.map((line) => (
        <Fact key={line.label} label={line.label} value={line.value} />
      ))}
    </Card>
  );
}

function Fact({
  label,
  value,
  action,
}: {
  label: string;
  value: string;
  action?: { label: string; onPress: () => void };
}) {
  const colors = useColors();
  return (
    <View style={styles.fact}>
      <Text style={{ color: colors.ink, flex: 1 }}>
        {label}: {value}
      </Text>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} style={[styles.smallAdd, { backgroundColor: colors.growth }]}>
          <Text style={{ color: colors.onAccent, fontWeight: "800" }}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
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
  if (unit === "lbs") return `${trimFixed(grams / 453.59237, 1)} lb`;
  return `${trimFixed(grams / 1000, 2)} kg`;
}

function formatStatHeight(cm: number, unit: WeightUnit): string {
  if (unit === "lbs") return `${trimFixed(cm / 2.54, 1)} in`;
  return `${trimFixed(cm, 1)} cm`;
}

function trimFixed(value: number, digits: number): string {
  return value.toFixed(digits);
}

function signedStatWeight(grams: number, unit: WeightUnit): string {
  const sign = grams > 0 ? "+" : grams < 0 ? "−" : "";
  return `${sign}${formatStatWeight(Math.abs(grams), unit)}`;
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  title: { fontSize: 18, fontWeight: "800" },
  section: { fontSize: 16, fontWeight: "800", marginTop: 8 },
  fact: { flexDirection: "row", alignItems: "center", gap: 8 },
  heightRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  smallAdd: { minHeight: 36, borderRadius: 12, paddingHorizontal: 12, alignItems: "center", justifyContent: "center" },
});
