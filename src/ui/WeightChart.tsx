import { useMemo, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polyline, Text as SvgText } from "react-native-svg";

import { calendarDaysBetween } from "@/domain/dates";
import { PERCENTILE_Z, valueAtZ } from "@/domain/lms";
import type { Sex } from "@/domain/types";
import { weightForAgeLms } from "@/domain/who";
import { translate, type Locale } from "@/i18n";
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
}: {
  locale: Locale;
  sex: Sex;
  birthDate: string;
  birthWeightG: number;
  weights: { measuredOn: string; weightG: number }[];
  height?: number;
  compact?: boolean;
  weightUnit?: "kg" | "lbs";
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const pad = compact
    ? { left: 30, right: 6, top: 6, bottom: 16 }
    : { left: 44, right: 10, top: 16, bottom: 32 };

  const model = useMemo(() => {
    const ages = weights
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
      const lms = weightForAgeLms(sex, day);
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
      birthWeightG / 1000,
      ...ages.map((point) => point.kg),
    ].filter((value) => Number.isFinite(value));
    const min = Math.min(...ys);
    const max = Math.max(...ys);
    const span = Math.max(0.4, max - min);
    return { ages, xMax, bands, yMin: min - span * 0.08, yMax: max + span * 0.08 };
  }, [birthDate, birthWeightG, sex, weights]);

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
            <SvgText key={`y-${tick}`} x={2} y={yOf(tick) + 3} fill={colors.muted} fontSize={labelSize}>
              {tick.toFixed(1)}
            </SvgText>
          ))}
          <Path d={area("p3", "p97")} fill={colors.bandWide} stroke={colors.bandWideStroke} strokeWidth={1.5} />
          <Path d={area("p15", "p85")} fill={colors.bandMid} stroke={colors.bandMidStroke} strokeWidth={1.5} />
          <Polyline points={line("p50")} fill="none" stroke={colors.ink} strokeWidth={4} />
          <Polyline points={line("p50")} fill="none" stroke={colors.onAccent} strokeWidth={1.75} />
          <Circle
            cx={xOf(0)}
            cy={yOf(birthWeightG / 1000)}
            r={dot}
            fill={colors.onAccent}
            stroke={colors.growth}
            strokeWidth={2}
          />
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
            <SvgText key={`x-${day}`} x={xOf(day) - 6} y={height - 16} fill={colors.muted} fontSize={labelSize}>
              {Math.round(day / 7)}
            </SvgText>
          ))}
          <SvgText x={4} y={12} fill={colors.ink} fontSize={11} fontWeight="700">
            {weightUnit === "lbs" ? "lbs" : "kg"}
          </SvgText>
          <SvgText x={pad.left} y={height - 2} fill={colors.ink} fontSize={11} fontWeight="700">
            {translate(locale, "chartAge")}
          </SvgText>
        </Svg>
      ) : (
        <View style={{ height }} />
      )}
      {compact ? null : (
        <View style={styles.legend}>
          <Legend swatch={colors.bandWide} label="3 / 97" />
          <Legend swatch={colors.bandMid} label="15 / 85" />
          <Legend swatch={colors.onAccent} label="50" />
          <Legend swatch={colors.growth} label={translate(locale, "legendBaby")} />
        </View>
      )}
    </View>
  );
}

function Legend({ swatch, label }: { swatch: string; label: string }) {
  const colors = useColors();
  return (
    <View style={styles.legendItem}>
      <View style={[styles.swatch, { backgroundColor: swatch, borderColor: colors.line, borderWidth: 1 }]} />
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  axis: { fontSize: 12, fontWeight: "700", marginBottom: 4 },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 4 },
  legendItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
});

export type { Point };
