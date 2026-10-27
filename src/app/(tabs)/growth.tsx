import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";

import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { dailyDiapers } from "@/domain/diapers";
import {
  daysToRegainBirthWeight,
  latestWeighIn,
  percentChangeFromBirth,
  recentGainIntervals,
} from "@/domain/growth";
import { describePercentile, zScore } from "@/domain/lms";
import { formatWeight } from "@/domain/measure";
import { dailyFeedVolume, monthlyWeightGain, type VolumeWindow } from "@/domain/trends";
import { velocityReference, weightForAgeLms } from "@/domain/who";
import { translate } from "@/i18n";
import { formatDay, formatSignedPercent, percentileCopy, velocityCopy } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { PoopChart, WetDiaperChart } from "@/ui/DiaperCharts";
import { GainChart, VolumeChart } from "@/ui/TrendCharts";
import { WeightChart } from "@/ui/WeightChart";
import { FeedContextCard } from "@/ui/FeedContextCard";
import { useColors } from "@/ui/theme";
import { BigButton, Card, Disclaimer, Muted, Screen, Title } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

export default function GrowthScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const now = useNow(false);
  const [volumeWindow, setVolumeWindow] = useState<VolumeWindow>("14");
  const scrollRef = useRef<ScrollViewInstance>(null);
  const compareY = useRef(0);
  const params = useLocalSearchParams<{ focus?: string | string[] }>();
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  useEffect(() => {
    if (focus !== "compare") return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, compareY.current - 8), animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [focus]);
  if (!baby) return null;
  const today = todayDateKey(new Date(now));
  const volumeDays = dailyFeedVolume({
    feeds: app.feeds,
    birthDate: baby.birthDate,
    birthWeightG: baby.birthWeightG,
    weights: app.weights,
    today,
    window: volumeWindow,
    nowMs: now,
  });
  const diaperDays = dailyDiapers({
    diapers: app.diapers,
    birthDate: baby.birthDate,
    today,
    days: 30,
  });
  const monthGains = monthlyWeightGain({
    birthDate: baby.birthDate,
    birthWeightG: baby.birthWeightG,
    sex: baby.sex,
    weights: app.weights,
    today,
  });

  const latest = latestWeighIn(app.weights);
  const ageDays = latest ? calendarDaysBetween(baby.birthDate, latest.measuredOn) : null;
  const percent = latest ? percentChangeFromBirth(baby.birthWeightG, latest.weightG) : null;
  const regain = daysToRegainBirthWeight(baby.birthDate, baby.birthWeightG, app.weights);
  const gains = recentGainIntervals(app.weights);
  const lms = ageDays != null && ageDays >= 0 ? weightForAgeLms(baby.sex, ageDays) : null;
  const percentile =
    lms && latest ? describePercentile(zScore(lms, latest.weightG / 1000)) : null;
  const showLoss =
    percent != null && percent <= -10 && ageDays != null && ageDays >= 0 && ageDays <= 14;

  return (
    <Screen
      footer={
        <BigButton
          label={t("addWeight")}
          background={colors.primaryStrong}
          color={colors.onAccent}
          onPress={() => router.push("/weight/new")}
        />
      }
    >
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{baby.name}</Title>
        <Muted>
          {formatDay(baby.birthDate, app.locale)} · {formatWeight(baby.birthWeightG, app.weightUnit)}
        </Muted>
        <View
          onLayout={(event) => {
            compareY.current = event.nativeEvent.layout.y;
            if (focus === "compare") {
              scrollRef.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - 8), animated: false });
            }
          }}
        >
          <FeedContextCard />
        </View>
        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("chartTitle")}</Text>
          <WeightChart
            locale={app.locale}
            sex={baby.sex}
            birthDate={baby.birthDate}
            birthWeightG={baby.birthWeightG}
            weights={app.weights}
          />
          <Muted>{t("whoAttribution")}</Muted>
        </Card>

        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("volumeTitle")}</Text>
          <VolumeChart
            days={volumeDays}
            locale={app.locale}
            window={volumeWindow}
            onWindow={setVolumeWindow}
          />
        </Card>

        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("wetChartTitle")}</Text>
          <WetDiaperChart days={diaperDays} locale={app.locale} />
          <Pressable accessibilityRole="button" onPress={() => router.push("/sources")}>
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("contextSources")}</Text>
          </Pressable>
          <Disclaimer text={t("disclaimerShort")} />
        </Card>

        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("poopChartTitle")}</Text>
          <PoopChart days={diaperDays} locale={app.locale} />
          <Pressable accessibilityRole="button" onPress={() => router.push("/sources")}>
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("contextSources")}</Text>
          </Pressable>
          <Disclaimer text={t("disclaimerShort")} />
        </Card>

        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("gainChartTitle")}</Text>
          <GainChart months={monthGains} locale={app.locale} />
        </Card>

        {latest && percent != null ? (
          <Card>
            <Muted>{t("fromBirth")}</Muted>
            <Text style={[styles.figure, { color: colors.ink }]}>
              {t("percentFromBirth", { value: formatSignedPercent(percent) })}
            </Text>
            <Muted>
              {formatDay(latest.measuredOn, app.locale)} · {formatWeight(latest.weightG, app.weightUnit)}
            </Muted>
            {percentile ? (
              <Text style={{ color: colors.ink, fontWeight: "700" }}>
                {percentileCopy(app.locale, percentile)}
              </Text>
            ) : ageDays != null && ageDays > 730 ? (
              <Muted>{t("outOfTable")}</Muted>
            ) : null}
            {showLoss ? <Text style={{ color: colors.ink, lineHeight: 22 }}>{t("lossNote")}</Text> : null}
            <Disclaimer text={t("disclaimerShort")} />
          </Card>
        ) : (
          <Muted>{t("noWeights")}</Muted>
        )}

        <Card>
          <Muted>{t("regainTitle")}</Muted>
          <Text style={[styles.figure, { color: colors.ink }]}>
            {regain == null ? t("regainNone") : t("regainDay", { day: regain })}
          </Text>
          <Disclaimer text={t("disclaimerShort")} />
        </Card>

        <Card>
          <Muted>{t("dailyGain")}</Muted>
          {gains.length === 0 ? <Text style={{ color: colors.ink }}>{t("gainNone")}</Text> : null}
          {gains.map((gain) => {
            const fromDay = calendarDaysBetween(baby.birthDate, gain.fromDate);
            const toDay = calendarDaysBetween(baby.birthDate, gain.toDate);
            const reference =
              gain.gramsPerDay == null
                ? null
                : velocityReference({
                    sex: baby.sex,
                    birthWeightG: baby.birthWeightG,
                    fromDay,
                    toDay,
                  });
            return (
              <View key={`${gain.fromDate}-${gain.toDate}`} style={styles.gain}>
                <Text style={{ color: colors.ink, fontWeight: "700" }}>
                  {gain.gramsPerDay == null
                    ? t("gainShort", { days: gain.days })
                    : t("gainLine", {
                        from: formatDay(gain.fromDate, app.locale),
                        to: formatDay(gain.toDate, app.locale),
                        days: gain.days,
                        rate: Math.round(gain.gramsPerDay * 10) / 10,
                      })}
                </Text>
                {reference ? <Muted>{velocityCopy(app.locale, baby.sex, reference)}</Muted> : null}
              </View>
            );
          })}
          <Disclaimer text={t("disclaimerShort")} />
        </Card>

        {app.weights.map((weight) => (
          <Pressable
            key={weight.id}
            accessibilityRole="button"
            onPress={() => router.push(`/weight/${weight.id}`)}
            style={[styles.weightRow, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatDay(weight.measuredOn, app.locale)}</Text>
            <Text style={{ color: colors.muted }}>{formatWeight(weight.weightG, app.weightUnit)}</Text>
          </Pressable>
        ))}
        <Pressable accessibilityRole="button" onPress={() => router.push("/sources")}>
          <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("sourcesTitle")}</Text>
        </Pressable>
        <Disclaimer text={t("disclaimerFull")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 28 },
  chartTitle: { fontSize: 18, fontWeight: "800" },
  figure: { fontSize: 26, lineHeight: 32, fontWeight: "800" },
  gain: { gap: 4, paddingTop: 8 },
  weightRow: {
    minHeight: 48,
    borderBottomWidth: 1,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
});
