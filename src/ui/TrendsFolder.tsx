import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { usesBottles } from "@/domain/insights";
import { todayTotals } from "@/domain/stats";
import { todayDateKey } from "@/domain/dates";
import type { Baby } from "@/domain/types";
import { formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT, type EntryTab } from "@/state/settings";
import { DailyChart } from "@/ui/DailyChart";
import { folderFill, folderMuted, FolderTabs } from "@/ui/FolderTabs";
import { Section } from "@/ui/layout";
import { Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";
import { useWeek } from "@/ui/useWeek";

const TABS: readonly EntryTab[] = ["feed", "change", "sleep", "tummy"];

/** One kind at a time, in the same folder as Home: its days as bars, then its week in numbers. */
export function TrendsFolder({ baby }: { baby: Baby }) {
  const log = useLog();
  const { locale, trackSleep, trackTummy } = useSettings();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const [open, setOpen] = useState<EntryTab>("feed");
  const week = useWeek(baby);
  const tabs = TABS.filter((kind) => (kind !== "sleep" || trackSleep) && (kind !== "tummy" || trackTummy));
  const tab = tabs.includes(open) ? open : "feed";
  const muted = folderMuted(tab);
  const rows = week.rows.filter((row) => row.tab === tab);
  const { lastDirtyAt } = todayTotals(log, todayDateKey(new Date(now)));
  return (
    <Section title={t("trends")}>
      <View>
        <FolderTabs tabs={tabs} tab={tab} onTab={setOpen} />
        <View style={[styles.panel, { backgroundColor: folderFill(colors, tab) }]}>
          <DailyChart key={tab} kind={tab === "feed" ? (usesBottles(log, now) ? "bottle" : "feeds") : tab} baby={baby} behind={folderFill(colors, tab)} />
          <View style={styles.week}>
            <Text variant="strong">{t("lastSevenDays")}</Text>
            {rows.length === 0 ? (
              <Text variant="small" tone={muted}>
                {t("nothingYet")}
              </Text>
            ) : null}
            {rows.map((row) => (
              <StatRow key={row.label} {...row} muted={muted} />
            ))}
            {rows.some((row) => row.change != null) ? (
              <Text variant="small" tone={muted}>
                {t("weekChangeNote")}
              </Text>
            ) : null}
          </View>
          {tab === "change" && lastDirtyAt ? (
            <StatRow label={t("lastDirty")} value={formatSpan(now - Date.parse(lastDirtyAt), locale)} change={null} muted={muted} />
          ) : null}
        </View>
      </View>
    </Section>
  );
}

function StatRow({
  label,
  value,
  change,
  muted,
}: {
  label: string;
  value: string;
  change: string | null;
  muted: ReturnType<typeof folderMuted>;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <View
      accessible
      accessibilityLabel={[`${label}: ${value}`, change ? t("weekChange", { change }) : null].filter(Boolean).join(", ")}
      style={[styles.row, { borderColor: colors.border }]}
    >
      <Text variant="small" tone={muted} style={styles.label}>
        {label}
      </Text>
      <View style={styles.values}>
        <Text variant="strong" tabular style={styles.value}>
          {value}
        </Text>
        {change ? (
          <Text variant="label" tone={muted} tabular>
            {change}
          </Text>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: { borderBottomLeftRadius: radius.card, borderBottomRightRadius: radius.card, padding: space.l, gap: space.m },
  week: { gap: 0 },
  row: { flexDirection: "row", alignItems: "center", gap: space.m, paddingVertical: space.s, borderTopWidth: 1 },
  label: { flex: 1 },
  values: { alignItems: "flex-end", flexShrink: 1 },
  value: { textAlign: "right" },
});
