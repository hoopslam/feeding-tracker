import { useCallback } from "react";
import { StyleSheet, View } from "react-native";

import type { ActivityStats, Repository } from "@/data/repository";
import { addDays, todayDateKey } from "@/domain/dates";
import type { Baby } from "@/domain/types";
import type { Locale, Translate } from "@/i18n";
import { formatNumber, formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { Card } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useRepositoryQuery } from "@/ui/useRepositoryQuery";

const MINUTE_MS = 60_000;

/** Averages over the last seven full days. */
export function WeekStats({ baby }: { baby: Baby }) {
  const { locale } = useSettings();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const load = useCallback(
    (repository: Repository) => {
      const from = addDays(today, -7);
      return repository.activityStats(
        baby.id,
        from < baby.birthDate ? baby.birthDate : from,
        addDays(today, -1),
        new Date(now).toISOString(),
      );
    },
    [baby.id, baby.birthDate, today, now],
  );
  const stats = useRepositoryQuery(load, useLog());
  const rows = stats ? statRows(stats, locale, t) : [];
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {t("lastSevenDays")}
      </Text>
      {stats && rows.length === 0 ? <Muted>{t("nothingYet")}</Muted> : null}
      <View>
        {rows.map(([label, value], index) => (
          <View key={label} accessible style={[styles.row, { borderColor: colors.border, borderTopWidth: index > 0 ? 1 : 0 }]}>
            <Text variant="small" tone="textMuted" style={styles.label}>
              {label}
            </Text>
            <Text variant="strong" tabular>
              {value}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

/** Only what was logged. A missing average is left out instead of shown as zero. */
function statRows(stats: ActivityStats, locale: Locale, t: Translate): [label: string, value: string][] {
  const span = (minutes: number | null) => (minutes == null ? null : formatSpan(minutes * MINUTE_MS, locale));
  const perDay = (total: number, days: number) => (total > 0 && days > 0 ? total / days : null);
  const count = (value: number | null) => (value == null ? null : formatNumber(value));
  const bottle = perDay(stats.bottleMl, stats.bottleDays);
  const sleep = perDay(stats.sleepHours, stats.sleepDays);
  const rows: [string, string | null][] = [
    [t("statFeeds"), count(perDay(stats.feedCount, stats.feedDays))],
    [t("statFeedGap"), span(stats.avgFeedGapMin)],
    [t("statBottle"), bottle == null ? null : `${Math.round(bottle)} ml`],
    [t("statChanges"), count(perDay(stats.changeCount, stats.changeDays))],
    [t("statChangeGap"), span(stats.avgChangeGapMin)],
    [t("statSleep"), span(sleep == null ? null : sleep * 60)],
    [t("statLongestSleep"), span(stats.longestSleepHours == null ? null : stats.longestSleepHours * 60)],
    [t("statAwake"), span(stats.avgAwakeMin)],
  ];
  return rows.filter((row): row is [string, string] => row[1] != null);
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m, paddingVertical: space.m },
  label: { flex: 1 },
});
