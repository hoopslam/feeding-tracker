import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { formatWeight } from "@/domain/measure";
import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { dataStamp } from "@/ui/useHomeLog";
import { DayClock } from "@/ui/DayClock";
import { WeightChart } from "@/ui/WeightChart";
import { StatsCard } from "@/ui/StatsCard";
import { WeekChart } from "@/ui/WeekCharts";
import { useColors } from "@/ui/theme";
import { Card, Disclaimer, InfoLine, Screen } from "@/ui/ui";
import { tapHaptic } from "@/ui/haptics";
import { useCoarseNow, useNow } from "@/ui/useNow";

export default function GrowthScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const now = useNow(false);
  const coarse = useCoarseNow();
  const [clockDate, setClockDate] = useState(() => todayDateKey());
  const scrollRef = useRef<ScrollViewInstance>(null);
  const compareY = useRef(0);
  const params = useLocalSearchParams<{ focus?: string | string[] }>();
  const focus = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const chartKey = `${dataStamp(app.feeds)}|${dataStamp(app.diapers)}|${dataStamp(app.sleeps)}|${dataStamp(app.weights)}|${dataStamp(app.heights)}`;
  useEffect(() => {
    if (focus !== "compare") return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, compareY.current - 8), animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [focus]);
  if (!baby) return null;

  return (
    <Screen padBottom={false}>
      <ScrollView ref={scrollRef} style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <View
          onLayout={(event) => {
            compareY.current = event.nativeEvent.layout.y;
            if (focus === "compare") {
              scrollRef.current?.scrollTo({ y: Math.max(0, event.nativeEvent.layout.y - 8), animated: false });
            }
          }}
        />
        <StatsCard
          locale={app.locale}
          babyName={baby.name}
          babyId={baby.id}
          onAddWeight={() => router.push("/weight/new")}
          onAddHeight={() => router.push("/height/new")}
          birthDate={baby.birthDate}
          birthWeightG={baby.birthWeightG}
          weights={app.weights}
          heights={app.heights}
          weightUnit={app.weightUnit}
          refreshKey={chartKey}
          now={coarse}
        />
        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("chartTitle")}</Text>
          <WeightChart
            locale={app.locale}
            sex={baby.sex}
            birthDate={baby.birthDate}
            birthWeightG={baby.birthWeightG}
            weights={app.weights}
            height={180}
            compact
            weightUnit={app.weightUnit}
            babyName={baby.name}
            currentLabel={false}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tapHaptic();
              router.push("/weight/new");
            }}
            style={[styles.add, { backgroundColor: colors.growth }]}
          >
            <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 16 }}>{t("homeAddWeight")}</Text>
          </Pressable>
          <InfoLine summary={t("chartAge")} detail={t("whoAttribution")} />
        </Card>

        <Card>
          <Text style={[styles.chartTitle, { color: colors.ink }]}>{t("heightChartTitle")}</Text>
          <WeightChart
            locale={app.locale}
            sex={baby.sex}
            birthDate={baby.birthDate}
            birthWeightG={baby.birthWeightG}
            weights={[]}
            lengths={app.heights}
            height={180}
            compact
            weightUnit={app.weightUnit}
            babyName={baby.name}
            currentLabel={false}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              tapHaptic();
              router.push("/height/new");
            }}
            style={[styles.add, { backgroundColor: colors.growth }]}
          >
            <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 16 }}>{t("addHeight")}</Text>
          </Pressable>
          <InfoLine summary={t("heightChartTitle")} detail={`${t("heightNote")} ${t("whoAttribution")}`} />
        </Card>

        <Card>
          <WeekChart kind="feed" locale={app.locale} babyId={baby.id} birthDate={baby.birthDate} refreshKey={chartKey} now={coarse} />
        </Card>
        <Card>
          <WeekChart kind="change" locale={app.locale} babyId={baby.id} birthDate={baby.birthDate} refreshKey={chartKey} now={coarse} />
        </Card>
        <Card>
          <WeekChart kind="sleep" locale={app.locale} babyId={baby.id} birthDate={baby.birthDate} refreshKey={chartKey} now={coarse} />
        </Card>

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
        {app.heights.map((height) => (
          <Pressable
            key={height.id}
            accessibilityRole="button"
            onPress={() => router.push(`/height/${height.id}`)}
            style={[styles.weightRow, { borderColor: colors.line }]}
          >
            <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatDay(height.measuredOn, app.locale)}</Text>
            <Text style={{ color: colors.muted }}>
              {app.weightUnit === "lbs" ? `${(height.heightCm / 2.54).toFixed(1)} in` : `${height.heightCm.toFixed(1)} cm`}
            </Text>
          </Pressable>
        ))}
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
  add: { minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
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
