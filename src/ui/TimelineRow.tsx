import { memo } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import type { ActivityItem, TimelineRow as Row } from "@/domain/timeline";
import { formatClock, formatDayHeading, formatSpan } from "@/i18n/format";
import { usePeople } from "@/state/account";
import { useSettings, useT } from "@/state/settings";
import { describeEntry, entryPath, glyphFor, isRunning } from "@/ui/describe";
import { folderFill } from "@/ui/FolderTabs";
import { MoreIcon } from "@/ui/icons";
import { SessionGlyph } from "@/ui/SessionGlyph";
import { Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";

const GLYPH = 32;

/** One entry on the rail: when, what, and who logged it when more than one person does. */
export const TimelineRow = memo(function TimelineRow({
  row,
  today,
  since = null,
  onOpen,
}: {
  row: Row;
  today: string;
  /** Time since this entry, in large type above it. Home sets it on the newest row. */
  since?: string | null;
  onOpen: (path: string) => void;
}) {
  const { locale } = useSettings();
  const colors = useColors();
  const t = useT();
  const who = useLoggedBy(row.item);
  const time = formatClock(row.item.at, locale);
  const text = describeEntry(row.item, locale, t);
  const running = isRunning(row.item);
  const kind = row.item.kind === "diaper" ? "change" : row.item.kind;
  const rail = <View style={[styles.rail, { backgroundColor: colors.outline }]} />;
  return (
    <View>
      {row.opensDay ? (
        <Text variant="heading" accessibilityRole="header" style={styles.day}>
          {formatDayHeading(row.day, today, locale)}
        </Text>
      ) : null}
      {since ? (
        <Text variant="title" numberOfLines={1} adjustsFontSizeToFit style={styles.since}>
          {since}
        </Text>
      ) : null}
      {row.gapMs != null ? (
        <View style={styles.gap}>
          <View style={styles.time} />
          <View style={styles.gapRail}>{rail}</View>
          <Text variant="label" tone="textMuted">
            {formatSpan(row.gapMs, locale)}
          </Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[time, text, running ? t("inProgress") : null, who].filter(Boolean).join(", ")}
        accessibilityHint={t("opensEntry")}
        onPress={() => onOpen(entryPath(row.item))}
        style={({ pressed }) => [styles.row, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text variant="small" tone="textMuted" tabular style={styles.time}>
          {time}
        </Text>
        <SessionGlyph start={glyphFor(row.item)} size={GLYPH} />
        <View style={[styles.bubble, { backgroundColor: folderFill(colors, kind) }]}>
          <View style={styles.text}>
            <Text variant="strong">{text}</Text>
            {running ? (
              <Text variant="label" tone={`${kind}Text`}>
                {t("inProgress")}
              </Text>
            ) : null}
            {who ? (
              <Text variant="small" tone={`${kind}Muted`}>
                {who}
              </Text>
            ) : null}
          </View>
          {/* The whole row opens the entry. The dots show that it can be edited. */}
          <MoreIcon color={colors[`${kind}Muted`]} size={20} />
        </View>
      </Pressable>
    </View>
  );
});

/** Null for a household of one. A row that has not synced yet was logged on this phone. */
function useLoggedBy(item: ActivityItem): string | null {
  const { members, userId } = usePeople();
  const t = useT();
  if (members.length < 2) return null;
  const { createdBy } = item.kind === "feed" ? item.feed : item.kind === "diaper" ? item.diaper : item.sleep;
  if (!createdBy || createdBy === userId) return t("you");
  return members.find((member) => member.userId === createdBy)?.displayName ?? t("formerMember");
}

const styles = StyleSheet.create({
  day: { marginTop: space.l, marginBottom: space.xs },
  since: { marginTop: space.xs, marginBottom: space.s },
  row: { minHeight: 52, flexDirection: "row", alignItems: "center", gap: space.m, paddingVertical: space.xs },
  time: { width: 72, textAlign: "right" },
  bubble: {
    flex: 1,
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.control + 4,
    paddingLeft: space.l,
    paddingRight: space.m,
    paddingVertical: space.s,
  },
  text: { flex: 1 },
  gap: { minHeight: 24, flexDirection: "row", alignItems: "center", gap: space.m },
  gapRail: { width: GLYPH, alignSelf: "stretch", alignItems: "center" },
  rail: { width: 2, flex: 1 },
});
