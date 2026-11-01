import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";

import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { dailyDiapers } from "@/domain/diapers";
import { latestWeighIn, percentChangeFromBirth, weeklyGain } from "@/domain/growth";
import { describePercentile, zScore } from "@/domain/lms";
import { formatWeight } from "@/domain/measure";
import { dailyFeedVolume, type VolumeWindow } from "@/domain/trends";
import { weightForAgeLms } from "@/domain/who";
import { translate } from "@/i18n";
import { formatDay, formatSignedPercent, percentileCopy } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { PoopChart, WetDiaperChart } from "@/ui/DiaperCharts";
import { VolumeChart } from "@/ui/TrendCharts";
import { WeeklyGainChart, WeightChart } from "@/ui/WeightChart";
import { FeedContextCard } from "@/ui/FeedContextCard";
import { useColors } from "@/ui/theme";
import { BigButton, Card, Disclaimer, InfoLine, Muted, Screen, Title } from "@/ui/ui";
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
  const latest = latestWeighIn(app.weights);
  const ageDays = latest ? calendarDaysBetween(baby.birthDate, latest.measuredOn) : null;
  const percent = latest ? percentChangeFromBirth(baby.birthWeightG, latest.weightG) : null;
  const weeks = weeklyGain(baby.birthDate, baby.birthWeightG, app.weights);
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
          background={colors.primary}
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
            weightUnit={app.weightUnit}
            babyName={baby.name}
          />
          <InfoLine summary={t("chartAge")} detail={t("whoAttribution")} />
        </Card>

        {volumeDays.some((day) => day.bottleMl > 0 || day.breastMinutes > 0) ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("volumeTitle")}</Text>
            <VolumeChart
              days={volumeDays}
              locale={app.locale}
              window={volumeWindow}
              onWindow={setVolumeWindow}
            />
          </Card>
        ) : null}

        {diaperDays.some((day) => day.wet > 0) ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("wetChartTitle")}</Text>
            <WetDiaperChart days={diaperDays} locale={app.locale} />
          </Card>
        ) : null}

        {diaperDays.some((day) => day.poop > 0) ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("poopChartTitle")}</Text>
            <PoopChart days={diaperDays} locale={app.locale} />
          </Card>
        ) : null}

        {weeks.length > 0 ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("gainPerWeek")}</Text>
            <WeeklyGainChart weeks={weeks} weightUnit={app.weightUnit} />
          </Card>
        ) : null}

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
            {showLoss ? <InfoLine summary={t("fromBirth")} detail={t("lossNote")} /> : null}
          </Card>
        ) : (
          <Muted>{t("noWeights")}</Muted>
        )}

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
