import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { todayTotals } from "@/domain/stats";
import type { Baby } from "@/domain/types";
import { formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { Card } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useWeek } from "@/ui/useWeek";

/** Averages over the last seven full days, each with its change from the seven before. */
export function WeekStats({ baby }: { baby: Baby }) {
  const t = useT();
  const { rows } = useWeek(baby);
  return (
    <StatCard title={t("lastSevenDays")}>
      {rows.length === 0 ? <Muted>{t("nothingYet")}</Muted> : null}
      <View>
        {rows.map((row, index) => (
          <StatRow key={row.label} {...row} first={index === 0} />
        ))}
      </View>
      {rows.some((row) => row.change != null) ? <Muted>{t("weekChangeNote")}</Muted> : null}
    </StatCard>
  );
}

/** What has been logged since midnight. Here a zero is an answer, so nothing is left out. */
export function TodayStats() {
  const log = useLog();
  const { locale } = useSettings();
  const t = useT();
  const now = useMinute();
  const today = todayTotals(log, todayDateKey(new Date(now)));
  const rows = [
    { label: t("feedsToday"), value: String(today.feeds) },
    { label: t("bottle"), value: `${today.bottleMl} ml` },
    { label: t("pee"), value: String(today.wet) },
    { label: t("poop"), value: String(today.dirty) },
    { label: t("lastDirty"), value: today.lastDirtyAt ? formatSpan(now - Date.parse(today.lastDirtyAt), locale) : "—" },
  ];
  return (
    <StatCard title={t("todaySoFar")}>
      <View>
        {rows.map((row, index) => (
          <StatRow key={row.label} {...row} first={index === 0} />
        ))}
      </View>
    </StatCard>
  );
}

function StatCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <Text variant="heading" accessibilityRole="header">
        {title}
      </Text>
      {children}
    </Card>
  );
}

function StatRow({ label, value, change = null, first }: { label: string; value: string; change?: string | null; first: boolean }) {
  const colors = useColors();
  const t = useT();
  return (
    <View
      accessible
      accessibilityLabel={[`${label}: ${value}`, change ? t("weekChange", { change }) : null].filter(Boolean).join(", ")}
      style={[styles.row, { borderColor: colors.border, borderTopWidth: first ? 0 : 1 }]}
    >
      <Text variant="small" tone="textMuted" style={styles.label}>
        {label}
      </Text>
      <View style={styles.values}>
        <Text variant="strong" tabular style={styles.value}>
          {value}
        </Text>
        {change ? (
          <Text variant="label" tone="textMuted" tabular>
            {change}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: space.m, paddingVertical: space.s },
  label: { flex: 1 },
  values: { alignItems: "flex-end", flexShrink: 1 },
  value: { textAlign: "right" },
});
