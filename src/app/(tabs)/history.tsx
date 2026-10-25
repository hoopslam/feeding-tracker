import { useRouter } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { breastElapsedMs, groupFeedsByDay, sideTotalsMs } from "@/domain/feeds";
import { translate } from "@/i18n";
import { formatClock, formatDay, formatMinutes } from "@/i18n/format";
import { useApp } from "@/state/AppState";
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
  const days = groupFeedsByDay(app.feeds, now);

  return (
    <Screen>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{t("tabHistory")}</Title>
        {days.length === 0 ? <Muted>{t("historyEmpty")}</Muted> : null}
        {days.map((day) => (
          <View key={day.date} style={styles.day}>
            <Text style={[styles.dayTitle, { color: colors.ink }]}>{formatDay(day.date, app.locale)}</Text>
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
            {day.feeds.map((feed) => {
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
        ))}
        <Disclaimer text={t("disclaimerShort")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 32 },
  day: { gap: 8 },
  dayTitle: { fontSize: 20, fontWeight: "800" },
  row: {
    minHeight: 52,
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
});
