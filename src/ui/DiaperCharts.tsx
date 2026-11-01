import { useState, type ReactNode } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import Svg, { Line, Rect, Text as SvgText } from "react-native-svg";

import type { DiaperDay } from "@/domain/diapers";
import { WET_REFERENCE_MIN } from "@/domain/diapers";
import { translate, type Locale } from "@/i18n";
import { useColors } from "@/ui/theme";
import { InfoLine } from "@/ui/ui";

export function WetDiaperChart({
  days,
  locale,
  compact = false,
}: {
  days: DiaperDay[];
  locale: Locale;
  compact?: boolean;
}) {
  return (
    <CountChart
      days={days}
      locale={locale}
      compact={compact}
      noteKey="wetChartNote"
      lineKey="wetChartLine"
      pick={(day) => day.wet}
      colorKey="primary"
      band
    />
  );
}

export function PoopChart({
  days,
  locale,
  compact = false,
}: {
  days: DiaperDay[];
  locale: Locale;
  compact?: boolean;
}) {
  return (
    <CountChart
      days={days}
      locale={locale}
      compact={compact}
      noteKey="poopChartNote"
      lineKey="poopChartLine"
      pick={(day) => day.poop}
      colorKey="change"
      band={false}
    />
  );
}

function CountChart({
  days,
  locale,
  compact,
  noteKey,
  lineKey,
  pick,
  colorKey,
  band,
}: {
  days: DiaperDay[];
  locale: Locale;
  compact: boolean;
  noteKey: "wetChartNote" | "poopChartNote";
  lineKey: "wetChartLine" | "poopChartLine";
  pick: (day: DiaperDay) => number;
  colorKey: "primary" | "change";
  band: boolean;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const height = compact ? 120 : 180;
  const slot = Math.max(width, days.length * (compact ? 0 : 28));
  return (
    <View onLayout={(event) => setWidth(event.nativeEvent.layout.width)} style={styles.block}>
      <InfoLine summary={translate(locale, lineKey)} detail={`${translate(locale, noteKey)} ${translate(locale, "whoAttribution")}`} />
      {width > 0 ? (
        <ChartScroll width={width} contentWidth={slot}>
          <Bars
            days={days}
            width={slot}
            height={height}
            compact={compact}
            pick={pick}
            fill={colors[colorKey]}
            band={band}
            locale={locale}
          />
        </ChartScroll>
      ) : (
        <View style={{ height }} />
      )}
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

function Bars({
  days,
  width,
  height,
  compact,
  pick,
  fill,
  band,
  locale,
}: {
  days: DiaperDay[];
  width: number;
  height: number;
  compact: boolean;
  pick: (day: DiaperDay) => number;
  fill: string;
  band: boolean;
  locale: Locale;
}) {
  const colors = useColors();
  const pad = { left: 28, right: 8, top: 8, bottom: compact ? 4 : 18 };
  const max = Math.max(band ? WET_REFERENCE_MIN + 2 : 4, ...days.map(pick));
  const innerW = Math.max(1, width - pad.left - pad.right);
  const innerH = height - pad.top - pad.bottom;
  const yOf = (value: number) => pad.top + ((max - value) / max) * innerH;
  const slot = days.length === 0 ? innerW : innerW / days.length;
  const bandTop = yOf(max);
  const bandBottom = yOf(WET_REFERENCE_MIN);

  return (
    <Svg width={width} height={height}>
      <SvgText x={0} y={11} fill={colors.ink} fontSize={11} fontWeight="700">
        {translate(locale, "axisCount")}
      </SvgText>
      <SvgText x={pad.left} y={height - 1} fill={colors.ink} fontSize={11} fontWeight="700">
        {translate(locale, "axisWeeks")}
      </SvgText>
      <Line x1={pad.left} x2={width - pad.right} y1={yOf(0)} y2={yOf(0)} stroke={colors.line} />
      {band
        ? days.map((day, index) =>
            day.wetReference == null ? null : (
              <Rect
                key={`${day.date}-band`}
                x={pad.left + slot * index}
                y={bandTop}
                width={slot}
                height={Math.max(0, bandBottom - bandTop)}
                fill={colors.wash}
              />
            ),
          )
        : null}
      {band && days.some((day) => day.wetReference != null) ? (
        <>
          <Line
            x1={pad.left + slot * days.findIndex((day) => day.wetReference != null)}
            x2={pad.left + slot * (days.findLastIndex((day) => day.wetReference != null) + 1)}
            y1={bandBottom}
            y2={bandBottom}
            stroke={colors.primary}
            strokeWidth={1}
            strokeDasharray="4 3"
          />
          <SvgText x={0} y={bandBottom + 4} fill={colors.muted} fontSize={10}>
            {WET_REFERENCE_MIN}
          </SvgText>
        </>
      ) : (
        <SvgText x={0} y={yOf(max) + 8} fill={colors.muted} fontSize={10}>
          {Math.round(max)}
        </SvgText>
      )}
      {days.map((day, index) => {
        const value = pick(day);
        if (value <= 0) return null;
        const barW = slot * 0.6;
        const x = pad.left + slot * index + slot * 0.2;
        const y = yOf(value);
        return (
          <Rect
            key={day.date}
            x={x}
            y={y}
            width={barW}
            height={Math.max(0, yOf(0) - y)}
            fill={fill}
            stroke={colors.ink}
            strokeWidth={1}
            rx={3}
          />
        );
      })}
      {days.map((day, index) =>
        !compact && (days.length <= 14 || index % 5 === 0 || index === days.length - 1) ? (
          <SvgText
            key={`${day.date}-x`}
            x={pad.left + slot * index}
            y={height - 2}
            fill={colors.muted}
            fontSize={9}
          >
            {day.date.slice(5)}
          </SvgText>
        ) : null,
      )}
    </Svg>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
});
