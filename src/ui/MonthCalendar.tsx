import { Pressable, StyleSheet, Text, View } from "react-native";

import { useColors } from "@/ui/theme";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function MonthCalendar({
  month,
  onMonth,
  marks,
  previousLabel,
  nextLabel,
}: {
  month: string;
  onMonth: (month: string) => void;
  marks: readonly { date: string; past: boolean }[];
  previousLabel: string;
  nextLabel: string;
}) {
  const colors = useColors();
  const cells = monthCells(month);
  const label = monthLabel(month);
  return (
    <View style={styles.block}>
      <View style={styles.nav}>
        <Pressable accessibilityRole="button" accessibilityLabel={previousLabel} onPress={() => onMonth(shiftMonth(month, -1))}>
          <Text style={[styles.navText, { color: colors.primaryStrong }]}>{previousLabel}</Text>
        </Pressable>
        <Text style={[styles.month, { color: colors.ink }]}>{label}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={nextLabel} onPress={() => onMonth(shiftMonth(month, 1))}>
          <Text style={[styles.navText, { color: colors.primaryStrong }]}>{nextLabel}</Text>
        </Pressable>
      </View>
      <View style={styles.row}>
        {WEEKDAYS.map((day, index) => (
          <Text key={`${day}-${index}`} style={[styles.weekday, { color: colors.muted }]}>
            {day}
          </Text>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((date, index) => {
          const mark = date ? marks.find((item) => item.date === date) : undefined;
          return (
            <View key={date ?? `empty-${index}`} style={styles.cell}>
              <Text style={{ color: colors.ink, fontSize: 13 }}>{date ? Number(date.slice(8)) : ""}</Text>
              {mark ? (
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: mark.past ? colors.danger : colors.primaryStrong },
                  ]}
                />
              ) : (
                <View style={styles.dot} />
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

function monthCells(month: string): (string | null)[] {
  const [yearText, monthText] = month.split("-");
  const year = Number(yearText);
  const monthIndex = Number(monthText) - 1;
  const first = new Date(Date.UTC(year, monthIndex, 1));
  const lead = (first.getUTCDay() + 6) % 7;
  const count = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const cells: (string | null)[] = Array.from({ length: lead }, () => null);
  for (let day = 1; day <= count; day += 1) {
    cells.push(`${yearText}-${monthText}-${String(day).padStart(2, "0")}`);
  }
  return cells;
}

function shiftMonth(month: string, delta: number): string {
  const [yearText, monthText] = month.split("-");
  const cursor = new Date(Date.UTC(Number(yearText), Number(monthText) - 1 + delta, 1));
  return `${cursor.getUTCFullYear()}-${String(cursor.getUTCMonth() + 1).padStart(2, "0")}`;
}

function monthLabel(month: string): string {
  const [yearText, monthText] = month.split("-");
  const date = new Date(Date.UTC(Number(yearText), Number(monthText) - 1, 1));
  return date.toLocaleDateString(undefined, { month: "long", year: "numeric", timeZone: "UTC" });
}

const styles = StyleSheet.create({
  block: { gap: 8 },
  nav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  navText: { fontSize: 13, fontWeight: "700" },
  month: { fontSize: 16, fontWeight: "800" },
  row: { flexDirection: "row" },
  weekday: { flex: 1, textAlign: "center", fontSize: 12, fontWeight: "700" },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "14.28%", minHeight: 36, alignItems: "center", justifyContent: "center" },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 2 },
});
