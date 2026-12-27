import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { shiftMonth } from "@/domain/chartRange";
import { addDays, localNoonFromDateKey } from "@/domain/dates";
import { formatDay } from "@/i18n/format";
import { useSettings } from "@/state/settings";
import { MonthNav } from "@/ui/MonthNav";
import { Text } from "@/ui/text";
import { radius, TOUCH, useColors } from "@/ui/theme";

const EARLIEST_MONTH = "2000-01";

/** A month of days with a dot under each one that has entries. Weeks start on Monday in Korean. */
export function MonthCalendar({
  selected,
  today,
  marked,
  onSelect,
}: {
  selected: string;
  today: string;
  marked: ReadonlySet<string>;
  onSelect: (date: string) => void;
}) {
  const { locale } = useSettings();
  const colors = useColors();
  const [month, setMonth] = useState(selected.slice(0, 7));
  const korean = locale === "ko";
  const weekdays = korean ? ["월", "화", "수", "목", "금", "토", "일"] : ["S", "M", "T", "W", "T", "F", "S"];
  const first = `${month}-01`;
  const blanks = (localNoonFromDateKey(first).getDay() + (korean ? 6 : 0)) % 7;
  const nextMonth = shiftMonth(month, 1);
  const days: string[] = [];
  for (let day = first; day.slice(0, 7) < nextMonth; day = addDays(day, 1)) days.push(day);

  return (
    <View>
      <MonthNav month={month} min={EARLIEST_MONTH} max={today.slice(0, 7)} onChange={setMonth} />
      <View style={styles.grid}>
        {weekdays.map((name, index) => (
          <Text key={index} variant="label" tone="textMuted" style={[styles.cell, styles.center]}>
            {name}
          </Text>
        ))}
        {Array.from({ length: blanks }, (_, index) => (
          <View key={`blank-${index}`} style={styles.cell} />
        ))}
        {days.map((day) => {
          const chosen = day === selected;
          const tone = chosen ? "onAccent" : day > today ? "textMuted" : "text";
          return (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={formatDay(day, locale)}
              accessibilityState={{ selected: chosen, disabled: day > today }}
              disabled={day > today}
              onPress={() => onSelect(day)}
              style={[styles.cell, styles.day, chosen ? { backgroundColor: colors.feed } : null]}
            >
              <Text variant="strong" tone={tone} tabular>
                {Number(day.slice(8))}
              </Text>
              <View style={[styles.dot, marked.has(day) ? { backgroundColor: colors[chosen ? "onAccent" : "feedText"] } : null]} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: `${100 / 7}%` },
  center: { textAlign: "center" },
  day: { minHeight: TOUCH, alignItems: "center", justifyContent: "center", borderRadius: radius.control },
  dot: { width: 5, height: 5, borderRadius: radius.round },
});
