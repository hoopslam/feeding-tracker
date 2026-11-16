import { Text } from "@/ui/ui";
import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Rect, Text as SvgText } from "react-native-svg";

import { calendarDaysBetween } from "@/domain/dates";
import { latestWeightDelta } from "@/domain/growth";
import { PERCENTILE_Z, valueAtZ } from "@/domain/lms";
import { formatWeight } from "@/domain/measure";
import type { Sex } from "@/domain/types";
import { lengthForAgeLms, weightForAgeLms } from "@/domain/who";
import { translate, type Locale } from "@/i18n";
import { chartPad, XAxisTitle, xTickY, YAxisTitle, yTickX } from "@/ui/chartAxis";
import { useColors } from "@/ui/theme";

type Point = { day: number; kg: number };

export function WeightChart({
  locale,
  sex,
  birthDate,
  birthWeightG,
  weights,
  height = 250,
  compact = false,
  weightUnit = "kg",
  babyName = "",
  currentLabel = true,
  lengths,
}: {
  locale: Locale;
  sex: Sex;
  birthDate: string;
  birthWeightG: number;
  weights: { measuredOn: string; weightG: number }[];
  height?: number;
  compact?: boolean;
  weightUnit?: "kg" | "lbs";
  babyName?: string;
  /** Home already prints the named current weight above the chart. */
  currentLabel?: boolean;
  /** When set, the chart is length-for-age in centimeters instead of weight. */
  lengths?: { measuredOn: string; heightCm: number }[];
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const basePad = chartPad(compact);
  const pad = { ...basePad, bottom: Math.max(basePad.bottom, 34) };
  const lengthMode = lengths != null;
  const current = latestWeightDelta(birthWeightG, birthDate, weights);
  const latestLength = [...(lengths ?? [])].sort((a, b) => a.measuredOn.localeCompare(b.measuredOn)).at(-1);
  const weightLabel = babyName.trim()
    ? translate(locale, lengthMode ? "namedHeight" : "namedWeight", { name: babyName.trim() })
    : translate(locale, lengthMode ? "babyHeightLabel" : "babyWeightLabel");
  const currentText = lengthMode
    ? latestLength
      ? weightUnit === "lbs"
        ? `${(latestLength.heightCm / 2.54).toFixed(1)} in`
        : `${latestLength.heightCm.toFixed(1)} cm`
      : ""
    : formatWeight(current.latestG, weightUnit);

  const model = useMemo(() => {
    const ages = lengthMode
      ? (lengths ?? [])
          .map((row) => ({
            day: calendarDaysBetween(birthDate, row.measuredOn),
            kg: row.heightCm,
          }))
          .filter((point) => point.day >= 0 && point.day <= 730)
      : weights
          .map((weight) => ({
            day: calendarDaysBetween(birthDate, weight.measuredOn),
            kg: weight.weightG / 1000,
          }))
          .filter((point) => point.day >= 0 && point.day <= 730);
    const latest = Math.max(0, ...ages.map((point) => point.day));
    const xMax = Math.min(730, Math.max(90, latest + 14));
    const step = xMax > 400 ? 2 : 1;
    const bands: { day: number; p3: number; p15: number; p50: number; p85: number; p97: number }[] = [];
    for (let day = 0; day <= xMax; day += step) {
      const lms = lengthMode ? lengthForAgeLms(sex, day) : weightForAgeLms(sex, day);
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
    const ys = [
      ...bands.flatMap((band) => [band.p3, band.p97]),
      ...(lengthMode ? [] : [birthWeightG / 1000]),
      ...ages.map((point) => point.kg),
    ].filter((value) => Number.isFinite(value));
    const min = Math.min(...ys);
    const max = Math.max(...ys);
    const span = Math.max(lengthMode ? 2 : 0.4, max - min);
    return { ages, xMax, bands, yMin: min - span * 0.08, yMax: max + span * 0.08 };
  }, [birthDate, birthWeightG, lengthMode, lengths, sex, weights]);

  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const xOf = (day: number) => pad.left + (day / model.xMax) * innerW;
  const yOf = (kg: number) =>
    pad.top + ((model.yMax - kg) / Math.max(0.001, model.yMax - model.yMin)) * innerH;
  const line = (key: "p3" | "p15" | "p50" | "p85" | "p97") =>
    model.bands
      .filter((band) => Number.isFinite(band[key]))
      .map((band) => `${xOf(band.day)},${yOf(band[key])}`)
      .join(" ");

  const area = (low: "p3" | "p15", high: "p85" | "p97") => {
    const rows = model.bands.filter((band) => Number.isFinite(band[low]) && Number.isFinite(band[high]));
    if (rows.length < 2) return "";
    const upper = rows.map((band) => `${xOf(band.day)} ${yOf(band[high])}`);
    const lower = [...rows].reverse().map((band) => `${xOf(band.day)} ${yOf(band[low])}`);
    return `M ${upper.join(" L ")} L ${lower.join(" L ")} Z`;
  };

  const yTicks = [0, 1, 2, 3].map((index) => model.yMin + ((model.yMax - model.yMin) * index) / 3);
  const xStep = compact ? 90 : 30;
  const xTicks = Array.from({ length: Math.floor(model.xMax / xStep) + 1 }, (_, index) => index * xStep).filter(
    (day) => day <= model.xMax,
  );
  const labelSize = compact ? 9 : 11;
  const dot = compact ? 3.5 : 4.5;

  return (
    <View
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      accessibilityLabel={translate(locale, "chartTitle")}
    >
      {currentLabel && currentText ? (
        <Text style={{ color: colors.ink, fontWeight: "800", marginBottom: 4 }}>
          {weightLabel} {currentText}
        </Text>
      ) : null}
      {width > 0 ? (
        <Svg width={width} height={height}>
          {yTicks.map((tick) => (
            <Line
              key={tick}
              x1={pad.left}
              x2={width - pad.right}
              y1={yOf(tick)}
              y2={yOf(tick)}
              stroke={colors.line}
              strokeWidth={1}
            />
          ))}
          {yTicks.map((tick) => (
            <SvgText
              key={`y-${tick}`}
              x={yTickX(pad)}
              y={yOf(tick) + 3}
              fill={colors.muted}
              fontSize={labelSize}
              textAnchor="end"
            >
              {lengthMode ? (weightUnit === "lbs" ? tick / 2.54 : tick).toFixed(1) : tick.toFixed(1)}
            </SvgText>
          ))}
          <Path d={area("p3", "p97")} fill={colors.primaryButton} fillOpacity={0.22} />
          <Path d={area("p15", "p85")} fill={colors.primaryButton} fillOpacity={0.45} />
          <Polyline points={line("p3")} fill="none" stroke={colors.primaryButton} strokeWidth={1.25} strokeDasharray="2 3" />
          <Polyline points={line("p97")} fill="none" stroke={colors.primaryButton} strokeWidth={1.25} strokeDasharray="2 3" />
          <Polyline points={line("p50")} fill="none" stroke={colors.ink} strokeWidth={4} />
          <Polyline points={line("p50")} fill="none" stroke={colors.onAccent} strokeWidth={1.75} />
          {lengthMode ? null : (
            <Circle
              cx={xOf(0)}
              cy={yOf(birthWeightG / 1000)}
              r={dot}
              fill={colors.onAccent}
              stroke={colors.growth}
              strokeWidth={2}
            />
          )}
          {model.ages.map((point) => (
            <Circle
              key={`${point.day}-${point.kg}`}
              cx={xOf(point.day)}
              cy={yOf(point.kg)}
              r={dot}
              fill={colors.onAccent}
              stroke={colors.growth}
              strokeWidth={2}
            />
          ))}
          {xTicks.map((day) => (
            <SvgText key={`x-${day}`} x={xOf(day) - 6} y={height - 18} fill={colors.muted} fontSize={labelSize}>
              {Math.round(day / 7)}
            </SvgText>
          ))}
          <YAxisTitle
            label={
              lengthMode
                ? translate(locale, weightUnit === "lbs" ? "axisIn" : "axisCm")
                : weightUnit === "lbs"
                  ? "lbs"
                  : translate(locale, "axisKg")
            }
            height={height}
            fill={colors.ink}
            pad={pad}
          />
          <XAxisTitle label={translate(locale, "weeksAxis")} height={height} fill={colors.ink} pad={pad} />
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      <View style={styles.legend}>
        <Legend swatch={colors.primaryButton} label={translate(locale, "legendMost")} opacity={0.22} />
        <Legend swatch={colors.primaryButton} label={translate(locale, "legendMiddle")} opacity={0.45} />
        <Legend swatch={colors.primaryButton} label={translate(locale, "legendDotted")} dashed />
      </View>
    </View>
  );
}

function Legend({
  swatch,
  label,
  dot = false,
  dashed = false,
  opacity = 1,
}: {
  swatch: string;
  label: string;
  dot?: boolean;
  dashed?: boolean;
  opacity?: number;
}) {
  const colors = useColors();
  return (
    <View style={styles.legendItem}>
      {dashed ? (
        <View style={[styles.dashed, { borderColor: swatch }]} />
      ) : (
        <View
          style={[
            dot ? styles.dot : styles.swatch,
            { backgroundColor: swatch, borderColor: colors.ink, borderWidth: 1, opacity },
          ]}
        />
      )}
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function WeeklyGainChart({
  weeks,
  weightUnit,
  locale,
}: {
  weeks: { week: number; grams: number; measured: boolean }[];
  weightUnit: "kg" | "lbs";
  locale: Locale;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const height = 180;
  const pad = chartPad(false);
  const unit = weightUnit === "lbs" ? "lbs" : translate(locale, "axisKg");
  const values = weeks.map((week) => (weightUnit === "lbs" ? week.grams / 453.59237 : week.grams / 1000));
  const max = Math.max(0.01, ...values.map((value) => Math.abs(value)));
  const innerH = height - pad.top - pad.bottom;
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
      {width > 0 ? (
        <Svg width={width} height={height}>
          <YAxisTitle label={unit} height={height} fill={colors.ink} pad={pad} />
          <XAxisTitle label={translate(locale, "chartAge")} height={height} fill={colors.ink} pad={pad} />
          {weeks.map((week, index) => {
            const slot = (width - pad.left - pad.right) / weeks.length;
            const value = values[index] ?? 0;
            const barH = (Math.abs(value) / max) * innerH;
            const x = pad.left + slot * index + slot * 0.2;
            const y = pad.top + innerH - barH;
            return (
              <Rect
                key={week.week}
                x={x}
                y={y}
                width={slot * 0.6}
                height={Math.max(1, barH)}
                fill={colors.feeding}
                fillOpacity={week.measured ? 0.55 : 0.28}
                stroke={colors.feeding}
                strokeWidth={1}
                strokeDasharray={week.measured ? undefined : "3 2"}
              />
            );
          })}
          {weeks.map((week, index) => {
            const slot = (width - pad.left - pad.right) / weeks.length;
            return (
              <SvgText key={`w-${week.week}`} x={pad.left + slot * index} y={xTickY(height)} fill={colors.muted} fontSize={10}>
                {week.week}
              </SvgText>
            );
          })}
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  axis: { fontSize: 12, fontWeight: "700", marginBottom: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  swatch: { width: 14, height: 10, borderRadius: 2 },
  dashed: { width: 16, height: 0, borderTopWidth: 2, borderStyle: "dashed" },
  dot: { width: 10, height: 10, borderRadius: 5 },
});

export type { Point };
