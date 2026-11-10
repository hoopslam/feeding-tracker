import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View, type ScrollViewInstance } from "react-native";

import { todayDateKey } from "@/domain/dates";
import { formatWeight } from "@/domain/measure";
import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { DayClock } from "@/ui/DayClock";
import { WeightChart } from "@/ui/WeightChart";
import { WeekChart } from "@/ui/WeekCharts";
import { useColors } from "@/ui/theme";
import { BigButton, Card, Disclaimer, InfoLine, Muted, Screen, Title } from "@/ui/ui";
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
  useEffect(() => {
    if (focus !== "compare") return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, compareY.current - 8), animated: false });
    }, 50);
    return () => clearTimeout(timer);
  }, [focus]);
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
          />
          <InfoLine summary={t("chartAge")} detail={t("whoAttribution")} />
        </Card>

        <Card>
          <WeekChart
            kind="feed"
            locale={app.locale}
            birthDate={baby.birthDate}
            birthWeightG={baby.birthWeightG}
            weights={app.weights}
            feeds={app.feeds}
            diapers={app.diapers}
            sleeps={app.sleeps}
            now={coarse}
          />
        </Card>
        <Card>
          <WeekChart
            kind="change"
            locale={app.locale}
            birthDate={baby.birthDate}
            birthWeightG={baby.birthWeightG}
            weights={app.weights}
            feeds={app.feeds}
            diapers={app.diapers}
            sleeps={app.sleeps}
            now={coarse}
          />
        </Card>
        <Card>
          <WeekChart
            kind="sleep"
            locale={app.locale}
            birthDate={baby.birthDate}
            birthWeightG={baby.birthWeightG}
            weights={app.weights}
            feeds={app.feeds}
            diapers={app.diapers}
            sleeps={app.sleeps}
            now={coarse}
          />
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
