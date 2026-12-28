import { useRouter } from "expo-router";
import { useCallback, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { calendarDaysBetween } from "@/domain/dates";
import { latestWeightDelta, weeklyGain } from "@/domain/growth";
import { describePercentile, zScore } from "@/domain/lms";
import {
  chartLength,
  chartWeight,
  formatHeight,
  formatWeight,
  formatWeightChange,
  latestMeasurement,
} from "@/domain/measure";
import type { Baby } from "@/domain/types";
import { lengthForAgeLms, weightForAgeLms } from "@/domain/who";
import { formatDate, percentileCopy } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { Button } from "@/ui/controls";
import { GrowthChart } from "@/ui/GrowthChart";
import { Card } from "@/ui/layout";
import { HEIGHT, WEIGHT, type MeasureEntry, type MeasureKind } from "@/ui/measureKinds";
import { Muted, Text } from "@/ui/text";
import { space } from "@/ui/theme";

export function WeightCard({ baby }: { baby: Baby }) {
  const { weights } = useLog();
  const { locale, weightUnit } = useSettings();
  const t = useT();
  const latest = latestWeightDelta(baby.birthWeightG, baby.birthDate, weights);
  const ageAt = (date: string) => calendarDaysBetween(baby.birthDate, date);
  const lms = weightForAgeLms(baby.sex, ageAt(latest.measuredOn));
  const lmsAt = useCallback((day: number) => weightForAgeLms(baby.sex, day), [baby.sex]);
  const gain = weeklyGain(weights);
  const change =
    weights.length === 0
      ? t("birthWeight")
      : latest.previousOn
        ? t("sinceWeighIn", {
            amount: formatWeightChange(latest.deltaG, weightUnit),
            date: formatDate(latest.previousOn, locale),
          })
        : t("sinceBirth", { amount: formatWeightChange(latest.deltaG, weightUnit) });
  return (
    <MeasureCard
      kind={WEIGHT}
      value={formatWeight(latest.latestG, weightUnit)}
      details={[
        `${change} · ${formatDate(latest.measuredOn, locale)}`,
        gain
          ? t("weeklyGain", {
              amount: formatWeightChange(gain.gramsPerWeek, weightUnit),
              date: formatDate(gain.sinceOn, locale),
            })
          : null,
        lms ? percentileCopy(locale, describePercentile(zScore(lms, latest.latestG / 1000))) : null,
      ]}
    >
      <GrowthChart
        label={t("weightChart", { value: formatWeight(latest.latestG, weightUnit) })}
        unit={WEIGHT.unit(weightUnit)}
        points={[
          { day: 0, value: baby.birthWeightG / 1000 },
          ...weights.map((row) => ({ day: ageAt(row.measuredOn), value: row.weightG / 1000 })),
        ]}
        lmsAt={lmsAt}
        toUnit={(kg) => chartWeight(kg * 1000, weightUnit)}
      />
    </MeasureCard>
  );
}

export function HeightCard({ baby }: { baby: Baby }) {
  const { heights } = useLog();
  const { locale, weightUnit } = useSettings();
  const t = useT();
  const latest = latestMeasurement(heights);
  const lmsAt = useCallback((day: number) => lengthForAgeLms(baby.sex, day), [baby.sex]);
  const value = latest ? formatHeight(latest.heightCm, weightUnit) : "—";
  return (
    <MeasureCard kind={HEIGHT} value={value} details={[latest ? formatDate(latest.measuredOn, locale) : t("nothingYet")]}>
      <GrowthChart
        label={t("heightChart", { value })}
        unit={HEIGHT.unit(weightUnit)}
        points={heights.map((row) => ({
          day: calendarDaysBetween(baby.birthDate, row.measuredOn),
          value: row.heightCm,
        }))}
        lmsAt={lmsAt}
        toUnit={(cm) => chartLength(cm, weightUnit)}
      />
    </MeasureCard>
  );
}

function MeasureCard<Row extends MeasureEntry>({
  kind,
  value,
  details,
  children,
}: {
  kind: MeasureKind<Row>;
  value: string;
  details: readonly (string | null)[];
  children: ReactNode;
}) {
  const router = useRouter();
  const t = useT();
  return (
    <Card>
      <View>
        <Text variant="heading" accessibilityRole="header">
          {t(kind.title)}
        </Text>
        <Text variant="hero" tabular>
          {value}
        </Text>
        {details.map((detail) => (detail ? <Muted key={detail}>{detail}</Muted> : null))}
      </View>
      {children}
      <View style={styles.row}>
        <View style={styles.fill}>
          <Button kind="primary" label={t(kind.add)} onPress={() => router.push(`${kind.path}/new`)} />
        </View>
        <View style={styles.fill}>
          <Button label={t("allEntries")} onPress={() => router.push(kind.path)} />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.s },
  fill: { flex: 1 },
});
