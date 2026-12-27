import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline } from "react-native-svg";

import { PERCENTILE_Z, valueAtZ, type Lms } from "@/domain/lms";
import { WHO_MAX_DAY } from "@/domain/who";
import { useT } from "@/state/settings";
import { ChartText } from "@/ui/ChartText";
import { Legend } from "@/ui/Legend";
import { space, useColors } from "@/ui/theme";

type GrowthPoint = { day: number; value: number };

const HEIGHT = 220;
const PAD = { left: 40, right: 8, top: 10, bottom: 36 };
const MIN_DAYS = 90;
const OUTER_OPACITY = 0.22;
const INNER_OPACITY = 0.45;

/** Measurements over the WHO percentile bands. */
export function GrowthChart({
  label,
  unit,
  points,
  lmsAt,
  toUnit,
}: {
  label: string;
  unit: string;
  /** Kilograms or centimeters by age in days. */
  points: readonly GrowthPoint[];
  lmsAt: (day: number) => Lms | null;
  /** Converts to the unit on the axis. */
  toUnit: (value: number) => number;
}) {
  const colors = useColors();
  const t = useT();
  const [width, setWidth] = useState(0);
  const inTable = points.filter((point) => point.day >= 0 && point.day <= WHO_MAX_DAY).sort((a, b) => a.day - b.day);
  const lastDay = Math.min(WHO_MAX_DAY, Math.max(MIN_DAYS, (inTable[inTable.length - 1]?.day ?? 0) + 14));
  const bands = useMemo(() => percentileBands(lmsAt, lastDay), [lmsAt, lastDay]);

  const values = [...inTable.map((point) => point.value), ...bands.flatMap((band) => [band.p3, band.p97])];
  const low = Math.min(...values);
  const high = Math.max(...values);
  const margin = (high - low) * 0.06;
  const [bottom, top] = [low - margin, high + margin];

  const x = (day: number) => PAD.left + (day / lastDay) * (width - PAD.left - PAD.right);
  const y = (value: number) => PAD.top + ((top - value) / (top - bottom)) * (HEIGHT - PAD.top - PAD.bottom);
  const line = (key: Exclude<keyof Band, "day">, order: readonly Band[] = bands) =>
    order.map((band) => `${x(band.day)},${y(band[key])}`).join(" ");
  const area = (lower: "p3" | "p15", upper: "p85" | "p97") =>
    `M ${line(upper)} L ${line(lower, [...bands].reverse())} Z`;

  const yTicks = [0, 1, 2, 3, 4].map((index) => low + ((high - low) * index) / 4);
  const weekStep = lastDay > 365 ? 16 : lastDay > 180 ? 8 : 4;
  const weeks = Array.from({ length: Math.floor(lastDay / 7 / weekStep) + 1 }, (_, index) => index * weekStep);

  return (
    <View style={styles.block}>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={label}
        style={styles.chart}
        onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      >
        {width > 0 ? (
          <Svg width={width} height={HEIGHT}>
            {yTicks.map((tick) => (
              <Line key={tick} x1={PAD.left} x2={width - PAD.right} y1={y(tick)} y2={y(tick)} stroke={colors.border} />
            ))}
            <Path d={area("p3", "p97")} fill={colors.feed} fillOpacity={OUTER_OPACITY} />
            <Path d={area("p15", "p85")} fill={colors.feed} fillOpacity={INNER_OPACITY} />
            <Polyline points={line("p50")} fill="none" stroke={colors.feedText} strokeWidth={1.5} strokeDasharray="4 4" />
            <Polyline
              points={inTable.map((point) => `${x(point.day)},${y(point.value)}`).join(" ")}
              fill="none"
              stroke={colors.text}
              strokeWidth={2}
            />
            {inTable.map((point, index) => (
              <Circle
                key={`${point.day}-${index}`}
                cx={x(point.day)}
                cy={y(point.value)}
                r={4}
                fill={colors.surface}
                stroke={colors.text}
                strokeWidth={2}
              />
            ))}
            {yTicks.map((tick) => (
              <ChartText key={tick} x={PAD.left - 6} y={y(tick) + 4} textAnchor="end">
                {toUnit(tick).toFixed(1)}
              </ChartText>
            ))}
            {weeks.map((week) => (
              <ChartText key={week} x={x(week * 7)} y={HEIGHT - 20} textAnchor="middle">
                {week}
              </ChartText>
            ))}
            <ChartText x={PAD.left} y={HEIGHT - 4}>
              {`${unit} · ${t("ageInWeeks")}`}
            </ChartText>
          </Svg>
        ) : null}
      </View>
      <Legend
        items={[
          { label: t("legendOuter"), mark: { backgroundColor: colors.feed, opacity: OUTER_OPACITY } },
          { label: t("legendInner"), mark: { backgroundColor: colors.feed, opacity: INNER_OPACITY + OUTER_OPACITY } },
          { label: t("legendMiddle"), mark: { height: 0, borderTopWidth: 2, borderRadius: 0, borderColor: colors.feedText } },
        ]}
      />
    </View>
  );
}

type Band = { day: number; p3: number; p15: number; p50: number; p85: number; p97: number };

function percentileBands(lmsAt: (day: number) => Lms | null, lastDay: number): Band[] {
  const bands: Band[] = [];
  for (let day = 0; day <= lastDay; day += 2) {
    const lms = lmsAt(day);
    if (!lms) continue;
    bands.push({
      day,
      p3: valueAtZ(lms, PERCENTILE_Z.p3),
      p15: valueAtZ(lms, PERCENTILE_Z.p15),
      p50: valueAtZ(lms, PERCENTILE_Z.p50),
      p85: valueAtZ(lms, PERCENTILE_Z.p85),
      p97: valueAtZ(lms, PERCENTILE_Z.p97),
    });
  }
  return bands;
}

const styles = StyleSheet.create({
  block: { gap: space.s },
  chart: { height: HEIGHT },
});
