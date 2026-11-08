import { useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Rect, Text as SvgText } from "react-native-svg";

import { addDays, localDateKey, todayDateKey } from "@/domain/dates";
import { sleepOverlapMs } from "@/domain/sleep";
import type { Sleep } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { chartPad, YAxisTitle, yTickX } from "@/ui/chartAxis";
import { useColors } from "@/ui/theme";

export function SleepDayChart({
  sleeps,
  now,
  locale,
}: {
  sleeps: readonly Sleep[];
  now: number;
  locale: Locale;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const today = todayDateKey(new Date(now));
  const days = Array.from({ length: 14 }, (_, index) => addDays(today, index - 13));
  const hours = days.map((day) =>
    sleeps
      .filter((row) => row.deletedAt == null)
      .reduce((sum, row) => sum + sleepOverlapMs(row, day, now), 0) / 3_600_000,
  );
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? <Bars labels={days.map((day) => formatDay(day, locale).slice(0, 5))} values={hours} color={colors.sleep} axis={translate(locale, "axisHours")} /> : null}
    </View>
  );
}

export function SleepSessionChart({ sleeps, locale }: { sleeps: readonly Sleep[]; locale: Locale }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const done = sleeps
    .filter((row) => row.deletedAt == null && row.endedAt != null)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt))
    .slice(-14);
  const values = done.map((row) => Math.max(0, (Date.parse(row.endedAt ?? row.startedAt) - Date.parse(row.startedAt)) / 3_600_000));
  const labels = done.map((row) => formatDay(localDateKey(row.startedAt), locale).slice(0, 5));
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? <Bars labels={labels} values={values} color={colors.sleep} axis={translate(locale, "axisHours")} /> : null}
    </View>
  );
}

function Bars({ labels, values, color, axis }: { labels: string[]; values: number[]; color: string; axis: string }) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const height = 160;
  const pad = chartPad(false);
  const max = Math.max(1, ...values);
  const innerW = Math.max(1, (width || 1) - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const slot = values.length === 0 ? innerW : innerW / values.length;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <YAxisTitle label={axis} height={height} fill={colors.ink} pad={pad} />
          <SvgText x={yTickX(pad)} y={pad.top + 4} fill={colors.muted} fontSize={10} textAnchor="end">
            {max.toFixed(max >= 10 ? 0 : 1)}
          </SvgText>
          {values.map((value, index) => {
            const barH = (value / max) * innerH;
            return (
              <Rect
                key={`${labels[index]}-${index}`}
                x={pad.left + slot * index + slot * 0.2}
                y={pad.top + innerH - barH}
                width={slot * 0.6}
                height={Math.max(value > 0 ? 2 : 0, barH)}
                fill={color}
                fillOpacity={0.45}
              />
            );
          })}
        </Svg>
      ) : (
        <View style={styles.hold} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  hold: { height: 160 },
});
