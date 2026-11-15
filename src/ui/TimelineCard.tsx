import type { ReactNode } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/ui/theme";
import { Card, Muted } from "@/ui/ui";

export type TimelineRow = { key: string; title: string; detail?: string | null };
export type TimelineGroup = { key: string; label: string; rows: TimelineRow[] };

export function TimelineCard({ title, groups, footer }: { title: string; groups: TimelineGroup[]; footer?: ReactNode }) {
  const colors = useColors();
  return (
    <Card tone="alt">
      <Text style={[styles.title, { color: colors.inkAlt }]}>{title}</Text>
      <ScrollView style={styles.scroll} nestedScrollEnabled contentContainerStyle={styles.inner}>
        {groups.map((group) => (
          <View key={group.key}>
            <View style={styles.date}>
              <View style={[styles.rule, { backgroundColor: colors.lineAlt }]} />
              <Text style={{ color: colors.inkAlt, fontWeight: "800", fontSize: 13 }}>{group.label}</Text>
              <View style={[styles.rule, { backgroundColor: colors.lineAlt }]} />
            </View>
            {group.rows.map((row) => (
              <View key={row.key} style={styles.row}>
                <Text style={{ color: colors.inkAlt, fontWeight: "700" }}>{row.title}</Text>
                {row.detail ? <Muted>{row.detail}</Muted> : null}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
      {footer}
    </Card>
  );
}

const styles = StyleSheet.create({
  title: { fontSize: 18, fontWeight: "800" },
  scroll: { maxHeight: 360 },
  inner: { paddingBottom: 4 },
  date: { height: 28, flexDirection: "row", alignItems: "center", gap: 8 },
  rule: { flex: 1, height: 1 },
  row: { minHeight: 48, justifyContent: "center", gap: 2 },
});
