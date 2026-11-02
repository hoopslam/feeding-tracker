import { useState, type ReactNode } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import Svg, { Line, Polyline, Rect, Text as SvgText } from "react-native-svg";

import type { DailyVolume, MonthGain, VolumeWindow } from "@/domain/trends";
import { translate, type Locale } from "@/i18n";
import { monthWindowLabel } from "@/i18n/format";
import { chartPad, XAxisTitle, xTickY, YAxisTitle, yTickX } from "@/ui/chartAxis";
import { useColors } from "@/ui/theme";
import { InfoLine, Muted } from "@/ui/ui";

const WINDOWS: VolumeWindow[] = ["14", "30", "all"];

export function VolumeChart({
  days,
  locale,
  compact = false,
  window,
  onWindow,
}: {
  days: DailyVolume[];
  locale: Locale;
  compact?: boolean;
  window?: VolumeWindow;
  onWindow?: (window: VolumeWindow) => void;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(locale, key, vars);
  const slot = Math.max(width, days.length * (compact ? 0 : 28));
  const mlHeight = compact ? 96 : 168;
  const minuteHeight = compact ? 64 : 100;
  const hasBand = days.some((day) => day.referenceBandMl);
  const hasLine = days.some((day) => day.typicalDailyMl > 0);

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.block}>
      {onWindow && window ? (
        <View style={styles.switcher}>
          {WINDOWS.map((value) => {
            const selected = value === window;
            return (
              <Pressable
                key={value}
                accessibilityRole="button"
                onPress={() => onWindow(value)}
                style={[
                  styles.switch,
                  {
                    backgroundColor: selected ? colors.primary : colors.card,
                    borderColor: colors.line,
                  },
                ]}
              >
                <Text style={{ color: selected ? colors.onAccent : colors.ink, fontWeight: "700" }}>
                  {t(value === "14" ? "volume14" : value === "30" ? "volume30" : "volumeAll")}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}
      <InfoLine
        summary={t("volumeLineShort")}
        detail={`${t("volumeNote")} ${t("typicalRangeNote")} ${t("whoAttribution")}`}
      />
      {days.some((day) => day.bottleMl > 0) ? (
        <View style={styles.legend}>
          <Swatch color={colors.feed} label={t("breastMilk")} />
          <Swatch color={colors.bottle} label={t("formula")} />
          <Swatch color={colors.muted} label={t("unspecifiedContents")} />
          <Swatch color={colors.ink} label={t("typicalRange")} />
        </View>
      ) : null}
      {width > 0 ? (
        <ChartScroll width={width} contentWidth={slot}>
          {days.some((day) => day.bottleMl > 0) ? (
            <BottleBars days={days} width={slot} height={mlHeight} compact={compact} locale={locale} />
          ) : null}
          {days.some((day) => day.breastMinutes > 0) ? (
            <>
              <Text style={[styles.subhead, { color: colors.ink }]}>{t("breastMinutesTitle")}</Text>
              <MinuteBars days={days} width={slot} height={minuteHeight} compact={compact} locale={locale} />
            </>
          ) : null}
        </ChartScroll>
      ) : null}
    </View>
  );
}

export function GainChart({
  months,
  locale,
  compact = false,
}: {
  months: MonthGain[];
  locale: Locale;
  compact?: boolean;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(locale, key, vars);
  const height = compact ? 120 : 190;
  const slot = Math.max(width, months.length * (compact ? 0 : 72));
  const missing = months.filter((month) => month.status === "insufficient");

  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.block}>
      <InfoLine summary={t("gainChartLine")} detail={`${t("gainChartNote")} ${t("whoAttribution")}`} />
      {width > 0 ? (
        <ChartScroll width={width} contentWidth={slot}>
          <GainBars months={months} width={slot} height={height} locale={locale} compact={compact} />
        </ChartScroll>
      ) : (
        <View style={{ height }} />
      )}
      {missing.length > 0 ? (
        <Muted>
          {t("notEnoughWeighIns")}: {missing.map((month) => monthWindowLabel(locale, month.id)).join(", ")}
        </Muted>
      ) : null}
      {months
        .filter((month) => month.status === "partial" && month.coveredEndDay != null)
        .map((month) => (
          <Muted key={month.id}>
            {monthWindowLabel(locale, month.id)}:{" "}
            {t("partialGain", { from: month.startDay, to: month.coveredEndDay ?? month.startDay })}
          </Muted>
        ))}
    </View>
  );
}

function ChartScroll({
  width,
  contentWidth,
  children,
}: {
  width: number;
  contentWidth: number;
  children: ReactNode;
}) {
  if (contentWidth <= width + 1) return <View>{children}</View>;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator>
      <View style={{ width: contentWidth }}>{children}</View>
    </ScrollView>
  );
}

function BottleBars({
  days,
  width,
  height,
  compact,
  locale,
}: {
  days: DailyVolume[];
  width: number;
  height: number;
  compact: boolean;
  locale: Locale;
}) {
  const colors = useColors();
  const pad = chartPad(compact);
  const max = Math.max(
    100,
    ...days.map((day) => day.bottleMl),
    ...days.map((day) => day.referenceBandMl?.max ?? 0),
    ...days.map((day) => day.typicalDailyMl),
    ...days.map((day) => day.formulaRangeMaxMl),
  );
  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const yOf = (value: number) => pad.top + ((max - value) / max) * innerH;
  const slot = days.length === 0 ? innerW : innerW / days.length;
  const line = days
    .map((day, index) => `${pad.left + slot * index + slot / 2},${yOf(day.typicalDailyMl)}`)
    .join(" ");

  return (
    <Svg width={width} height={height}>
      <YAxisTitle label={translate(locale, "axisMl")} height={height} fill={colors.ink} pad={pad} />
      {compact ? null : (
        <XAxisTitle label={translate(locale, "axisWeeks")} height={height} fill={colors.ink} pad={pad} />
      )}
      <Line x1={pad.left} x2={width - pad.right} y1={yOf(0)} y2={yOf(0)} stroke={colors.line} />
      <SvgText x={yTickX(pad)} y={yOf(max) + 4} fill={colors.muted} fontSize={10} textAnchor="end">
        {Math.round(max)}
      </SvgText>
      {days.map((day, index) => {
        const x = pad.left + slot * index;
        const band = day.referenceBandMl;
        return band ? (
          <Rect
            key={`${day.date}-band`}
            x={x}
            y={yOf(band.max)}
            width={slot}
            height={Math.max(0, yOf(band.min) - yOf(band.max))}
            fill={colors.wash}
            fillOpacity={0.35}
          />
        ) : null;
      })}
      {days.length > 1 ? (
        <Polyline points={line} fill="none" stroke={colors.primaryStrong} strokeWidth={1.5} strokeDasharray="4 3" />
      ) : null}
      <Polyline
        points={days.map((day, index) => `${pad.left + slot * index + slot / 2},${yOf(day.formulaRangeMinMl)}`).join(" ")}
        fill="none"
        stroke={colors.ink}
        strokeWidth={1}
        strokeDasharray="2 3"
      />
      <Polyline
        points={days.map((day, index) => `${pad.left + slot * index + slot / 2},${yOf(day.formulaRangeMaxMl)}`).join(" ")}
        fill="none"
        stroke={colors.ink}
        strokeWidth={1}
        strokeDasharray="2 3"
      />
      {days.map((day, index) => {
        const x = pad.left + slot * index + slot * 0.2;
        const barW = slot * 0.6;
        const parts = [
          { value: day.formulaMl, color: colors.bottle },
          { value: day.breastMilkMl, color: colors.feed },
          { value: day.unspecifiedMl, color: colors.muted },
        ];
        let stacked = 0;
        return parts.map((part) => {
          if (part.value <= 0) return null;
          const y = yOf(stacked + part.value);
          const h = yOf(stacked) - y;
          stacked += part.value;
          return (
            <Rect
              key={`${day.date}-${part.color}`}
              x={x}
              y={y}
              width={barW}
              height={Math.max(0, h)}
              fill={part.color}
              fillOpacity={0.4}
              stroke={colors.ink}
              strokeWidth={1}
            />
          );
        });
      })}
      {days.map((day, index) =>
        !compact && (days.length <= 14 || index % 5 === 0 || index === days.length - 1) ? (
          <SvgText
            key={`${day.date}-x`}
            x={pad.left + slot * index}
            y={xTickY(height, compact)}
            fill={colors.muted}
            fontSize={9}
          >
            {shortDate(day.date)}
          </SvgText>
        ) : null,
      )}
    </Svg>
  );
}

function MinuteBars({
  days,
  width,
  height,
  compact,
  locale,
}: {
  days: DailyVolume[];
  width: number;
  height: number;
  compact: boolean;
  locale: Locale;
}) {
  const colors = useColors();
  const pad = chartPad(compact);
  const max = Math.max(10, ...days.map((day) => day.breastMinutes));
  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const yOf = (value: number) => pad.top + ((max - value) / max) * innerH;
  const slot = days.length === 0 ? innerW : innerW / days.length;
  return (
    <Svg width={width} height={height}>
      <YAxisTitle label={translate(locale, "axisMinutes")} height={height} fill={colors.ink} pad={pad} />
      <Line x1={pad.left} x2={width - pad.right} y1={yOf(0)} y2={yOf(0)} stroke={colors.line} />
      {days.map((day, index) => {
        const barW = slot * 0.6;
        const x = pad.left + slot * index + slot * 0.2;
        const y = yOf(day.breastMinutes);
        return (
          <Rect
            key={day.date}
            x={x}
            y={y}
            width={barW}
            height={Math.max(0, yOf(0) - y)}
            fill={colors.feed}
            fillOpacity={0.4}
            stroke={colors.feedStrong}
            strokeWidth={1}
          />
        );
      })}
      {days.map((day, index) =>
        day.breastSessions > 0 && !compact ? (
          <SvgText
            key={`${day.date}-n`}
            x={pad.left + slot * index + 2}
            y={12}
            fill={colors.ink}
            fontSize={9}
          >
            {translate(locale, "countUnit", { count: day.breastSessions })}
          </SvgText>
        ) : null,
      )}
    </Svg>
  );
}

function GainBars({
  months,
  width,
  height,
  locale,
  compact,
}: {
  months: MonthGain[];
  width: number;
  height: number;
  locale: Locale;
  compact: boolean;
}) {
  const colors = useColors();
  const pad = chartPad(compact);
  const values = months.flatMap((month) => [
    month.gramsPerDay ?? 0,
    month.reference.lowGPerDay,
    month.reference.highGPerDay,
    month.reference.medianGPerDay,
  ]);
  const min = values.length === 0 ? 0 : Math.min(...values, 0);
  const max = values.length === 0 ? 1 : Math.max(...values, 1);
  const span = Math.max(1, max - min);
  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const yOf = (value: number) => pad.top + ((max - value) / span) * innerH;
  const slot = months.length === 0 ? innerW : innerW / months.length;
  const median = months
    .map((month, index) => `${pad.left + slot * index + slot / 2},${yOf(month.reference.medianGPerDay)}`)
    .join(" ");

  return (
    <Svg width={width} height={height}>
      <YAxisTitle label={translate(locale, "axisGain")} height={height} fill={colors.ink} pad={pad} />
      {compact ? null : (
        <XAxisTitle label={translate(locale, "axisWeeks")} height={height} fill={colors.ink} pad={pad} />
      )}
      <Line x1={pad.left} x2={width - pad.right} y1={yOf(0)} y2={yOf(0)} stroke={colors.line} />
      {months.map((month, index) => {
        const x = pad.left + slot * index;
        const top = yOf(month.reference.highGPerDay);
        const bottom = yOf(month.reference.lowGPerDay);
        return (
          <Rect
            key={`${month.id}-band`}
            x={x}
            y={Math.min(top, bottom)}
            width={slot}
            height={Math.abs(bottom - top)}
            fill={colors.wash}
            fillOpacity={0.35}
          />
        );
      })}
      {months.length > 1 ? (
        <Polyline points={median} fill="none" stroke={colors.primaryStrong} strokeWidth={1.5} strokeDasharray="4 3" />
      ) : null}
      {months.map((month, index) => {
        if (month.gramsPerDay == null) return null;
        const x = pad.left + slot * index + slot * 0.22;
        const barW = slot * 0.56;
        const yZero = yOf(0);
        const yValue = yOf(month.gramsPerDay);
        const y = Math.min(yZero, yValue);
        return (
          <Rect
            key={month.id}
            x={x}
            y={y}
            width={barW}
            height={Math.max(1, Math.abs(yValue - yZero))}
            fill={month.gramsPerDay < 0 ? colors.danger : colors.growth}
            fillOpacity={0.4}
            stroke={month.gramsPerDay < 0 ? colors.danger : colors.growthStrong}
            strokeWidth={1}
          />
        );
      })}
      {months.map((month, index) => (
        <SvgText
          key={`${month.id}-label`}
          x={pad.left + slot * index + 2}
          y={xTickY(height, compact)}
          fill={colors.muted}
          fontSize={9}
        >
          {compact ? month.id : monthWindowLabel(locale, month.id)}
        </SvgText>
      ))}
      {months.map((month, index) =>
        month.totalGainG == null ? null : (
          <SvgText
            key={`${month.id}-total`}
            x={pad.left + slot * index + 2}
            y={12}
            fill={colors.ink}
            fontSize={9}
          >
            {translate(locale, "monthTotal", { grams: Math.round(month.totalGainG) })}
          </SvgText>
        ),
      )}
    </Svg>
  );
}

function Swatch({ color, label }: { color: string; label: string }) {
  const colors = useColors();
  return (
    <View style={styles.swatchRow}>
      <View style={[styles.swatch, { backgroundColor: color, borderColor: colors.line, borderWidth: 1 }]} />
      <Text style={{ color: colors.muted, fontSize: 12 }}>{label}</Text>
    </View>
  );
}

function shortDate(iso: string): string {
  const parts = iso.split("-");
  return `${Number(parts[1])}/${Number(parts[2])}`;
}

const styles = StyleSheet.create({
  block: { gap: 6 },
  switcher: { flexDirection: "row", gap: 8 },
  switch: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  legend: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  swatchRow: { flexDirection: "row", alignItems: "center", gap: 4 },
  swatch: { width: 10, height: 10, borderRadius: 5 },
  subhead: { fontSize: 13, fontWeight: "800", marginTop: 4 },
});
