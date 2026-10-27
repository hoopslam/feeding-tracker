import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { localDateKey } from "@/domain/dates";
import { countDiaper } from "@/domain/diapers";
import { breastElapsedMs, groupFeedsByDay, sideTotalsMs } from "@/domain/feeds";
import { translate } from "@/i18n";
import type { PoopColor } from "@/domain/types";
import { formatClock, formatDay, formatMinutes } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { DiaperKindMarks, DirtyIcon, WetIcon } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { Card, Disclaimer, Muted, Screen, Title } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

export default function HistoryScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const now = useNow(app.feeds.some((feed) => feed.endedAt == null));
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const feedDays = groupFeedsByDay(app.feeds, now);
  const diapersByDay = new Map<string, typeof app.diapers>();
  for (const diaper of app.diapers) {
    const key = localDateKey(diaper.at);
    const list = diapersByDay.get(key);
    if (list) list.push(diaper);
    else diapersByDay.set(key, [diaper]);
  }
  for (const list of diapersByDay.values()) list.sort((a, b) => b.at.localeCompare(a.at));
  const dates = [...new Set([...feedDays.map((day) => day.date), ...diapersByDay.keys()])].sort((a, b) =>
    b.localeCompare(a),
  );

  return (
    <Screen>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{t("tabHistory")}</Title>
        {dates.length === 0 ? <Muted>{t("historyEmpty")}</Muted> : null}
        {dates.map((date) => {
          const day = feedDays.find((item) => item.date === date);
          const diapers = diapersByDay.get(date) ?? [];
          const counts = diapers.reduce(
            (sum, row) => {
              const count = countDiaper(row.kind);
              return { wet: sum.wet + count.wet, poop: sum.poop + count.poop };
            },
            { wet: 0, poop: 0 },
          );
          return (
          <View key={date} style={styles.day}>
            <Text style={[styles.dayTitle, { color: colors.ink }]}>{formatDay(date, app.locale)}</Text>
            {day ? (
            <Card>
              <Text style={{ color: colors.ink, fontWeight: "700" }}>
                {t("dayFeeds")} {t("countUnit", { count: day.summary.feedCount })} · {t("dayBottle")}{" "}
                {day.summary.bottleMl} ml
              </Text>
              <Text style={{ color: colors.ink }}>
                {t("dayBreast")} {formatMinutes(day.summary.breastMinutes, app.locale)} · {t("left")}{" "}
                {formatMinutes(day.summary.leftMinutes, app.locale)} · {t("right")}{" "}
                {formatMinutes(day.summary.rightMinutes, app.locale)}
              </Text>
              <Muted>
                {day.summary.averageIntervalMinutes == null
                  ? t("noInterval")
                  : `${t("dayInterval")} ${Math.round(day.summary.averageIntervalMinutes)} ${
                      app.locale === "ko" ? "분" : "min"
                    }`}
              </Muted>
            </Card>
            ) : null}
            {diapers.length > 0 ? (
              <Card>
                <View style={styles.countStrip}>
                  <WetIcon color={colors.primary} size={18} />
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("wetCount", { count: counts.wet })}</Text>
                  <DirtyIcon color={colors.change} size={18} />
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{t("poopCount", { count: counts.poop })}</Text>
                </View>
              </Card>
            ) : null}
            {diapers.map((diaper) => (
              <Pressable
                key={diaper.id}
                accessibilityRole="button"
                onPress={() => router.push(`/diaper/${diaper.id}`)}
                style={[styles.row, { borderColor: colors.line }]}
              >
                <Text style={{ color: colors.ink, fontWeight: "700" }}>
                  {formatClock(diaper.at, app.locale)}
                </Text>
                <View style={styles.kind}>
                  <DiaperKindMarks
                    kind={diaper.kind}
                    color={diaper.kind === "poop" ? colors.change : colors.primary}
                    size={18}
                  />
                </View>
                <Text style={{ color: colors.muted, flex: 1 }}>
                  {t(diaper.kind)}
                  {diaper.poopColor ? ` · ${t(COLOR_KEY[diaper.poopColor])}` : ""}
                  {diaper.note ? ` · ${diaper.note}` : ""}
                </Text>
              </Pressable>
            ))}
            {(day?.feeds ?? []).map((feed) => {
              const totals = sideTotalsMs(feed, now);
              const label =
                feed.kind === "bottle"
                  ? `${t("bottle")} ${feed.bottleMl ?? 0} ml · ${
                      feed.bottleContents === "formula" ? t("formula") : t("breastMilk")
                    }`
                  : `${t("left")} ${formatMinutes(totals.left / 60_000, app.locale)} · ${t("right")} ${formatMinutes(
                      totals.right / 60_000,
                      app.locale,
                    )} · ${formatMinutes(breastElapsedMs(feed, now) / 60_000, app.locale)}`;
              return (
                <Pressable
                  key={feed.id}
                  accessibilityRole="button"
                  onPress={() => router.push(`/feed/${feed.id}`)}
                  style={[styles.row, { borderColor: colors.line }]}
                >
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>
                    {formatClock(feed.startedAt, app.locale)}
                  </Text>
                  <Text style={{ color: colors.muted, flex: 1 }}>{feed.endedAt == null ? t("inProgress") : label}</Text>
                </Pressable>
              );
            })}
          </View>
          );
        })}
        <Disclaimer text={t("disclaimerShort")} />
      </ScrollView>
    </Screen>
  );
}

const COLOR_KEY = {
  yellow: "colorYellow",
  green: "colorGreen",
  brown: "colorBrown",
  black: "colorBlack",
  red: "colorRed",
  white: "colorWhite",
} as const satisfies Record<PoopColor, "colorYellow" | "colorGreen" | "colorBrown" | "colorBlack" | "colorRed" | "colorWhite">;

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 32 },
  day: { gap: 8 },
  dayTitle: { fontSize: 20, fontWeight: "800" },
  countStrip: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  kind: { flexDirection: "row", alignItems: "center" },
  row: {
    minHeight: 52,
    borderBottomWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
});
