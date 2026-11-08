import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { dailyDiapers } from "@/domain/diapers";
import { latestWeighIn, weeklyGain } from "@/domain/growth";
import { formatWeight } from "@/domain/measure";
import { dailyFeedVolume, type VolumeWindow } from "@/domain/trends";
import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { PoopChart, WetDiaperChart } from "@/ui/DiaperCharts";
import { DayClock } from "@/ui/DayClock";
import { SleepDayChart, SleepSessionChart } from "@/ui/SleepCharts";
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
  const [clockDate, setClockDate] = useState(() => todayDateKey());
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
  const today = todayDateKey(new Date(now));
  const volumeDays = useMemo(
    () =>
      baby
        ? dailyFeedVolume({
            feeds: app.feeds,
            birthDate: baby.birthDate,
            birthWeightG: baby.birthWeightG,
            weights: app.weights,
            today,
            window: volumeWindow,
            nowMs: now,
          })
        : [],
    [app.feeds, app.weights, baby, now, today, volumeWindow],
  );
  const diaperDays = useMemo(
    () =>
      baby
        ? dailyDiapers({
            diapers: app.diapers,
            birthDate: baby.birthDate,
            today,
            days: 30,
          })
        : [],
    [app.diapers, baby, today],
  );
  const weeks = useMemo(
    () => (baby ? weeklyGain(baby.birthDate, baby.birthWeightG, app.weights) : []),
    [app.weights, baby],
  );
  const latest = latestWeighIn(app.weights);
  if (!baby) return null;

  return (
    <Screen padBottom={false}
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

        {weeks.length > 0 ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("gainPerWeek")}</Text>
            <WeeklyGainChart weeks={weeks} weightUnit={app.weightUnit} locale={app.locale} />
          </Card>
        ) : null}
        <Text style={[styles.figure, { color: colors.ink }]}>
          {t("gainedSinceBirth")}{" "}
          {(latest?.weightG ?? baby.birthWeightG) - baby.birthWeightG < 0 ? "−" : ""}
          {formatWeight(Math.abs((latest?.weightG ?? baby.birthWeightG) - baby.birthWeightG), app.weightUnit)}
        </Text>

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

        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("dayClock")}</Text>
          <DayClock
            date={clockDate}
            onDate={setClockDate}
            feeds={app.feeds}
            diapers={app.diapers}
            sleeps={app.sleeps}
            now={now}
            locale={app.locale}
          />
        </Card>
        {app.sleeps.some((row) => row.deletedAt == null) ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("sleepPerDay")}</Text>
            <SleepDayChart sleeps={app.sleeps} now={now} locale={app.locale} />
          </Card>
        ) : null}
        {app.sleeps.some((row) => row.deletedAt == null && row.endedAt != null) ? (
          <Card>
            <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("sleepSessions")}</Text>
            <SleepSessionChart sleeps={app.sleeps} locale={app.locale} />
          </Card>
        ) : null}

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
  content: { padding: 20, gap: 14, paddingBottom: 8 },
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
