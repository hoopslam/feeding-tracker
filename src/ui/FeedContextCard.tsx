import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { feedsOnDate, summarizeFeeds } from "@/domain/feeds";
import { latestWeighIn } from "@/domain/growth";
import { formatWeight } from "@/domain/measure";
import { feedContext } from "@/domain/ranges";
import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { Card, Muted } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

/** Published ranges for today. Lives on Growth; Home links here. */
export function FeedContextCard() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const now = useNow(false);
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  if (!baby) return null;

  const today = todayDateKey(new Date(now));
  const ageDays = Math.max(0, calendarDaysBetween(baby.birthDate, today));
  const latest = latestWeighIn(app.weights);
  const weightG = latest?.weightG ?? baby.birthWeightG;
  const context = feedContext(ageDays, weightG);
  const todayFeeds = feedsOnDate(app.feeds, today);
  const summary = summarizeFeeds(todayFeeds, now);
  const bottles = todayFeeds.filter((feed) => feed.kind === "bottle" && feed.bottleMl);
  const bottleAverage =
    bottles.length > 0
      ? Math.round(bottles.reduce((sum, feed) => sum + (feed.bottleMl ?? 0), 0) / bottles.length)
      : null;

  return (
    <Card>
      <Text style={[styles.section, { color: colors.ink }]}>{t("contextTitle")}</Text>
      <Compare
        label={
          context.feedsNote === "early"
            ? t("contextFeedsEarly")
            : context.feedsNote === "sixToTwelve"
              ? t("contextFeedsSix")
              : t("contextFeedsDemand")
        }
        actual={`${t("contextActual")} ${t("countUnit", { count: summary.feedCount })}`}
        published={
          context.feedsPerDay
            ? `${t("contextPublished")} ${context.feedsPerDay.min}–${context.feedsPerDay.max}`
            : t("contextPublished")
        }
        body={
          context.feedsNote === "early"
            ? t("contextFeedsEarlyBody")
            : context.feedsNote === "sixToTwelve"
              ? t("contextFeedsSixBody")
              : t("contextFeedsDemandBody")
        }
      />
      <Compare
        label={t("contextBottleDay")}
        actual={summary.bottleMl > 0 ? `${t("contextActual")} ${summary.bottleMl} ml` : t("noBottleToday")}
        published={`${t("contextPublished")} ${Math.round(context.formulaPerDayMl)} ml`}
        body={`${t("contextBottleDayBody")} ${
          latest
            ? t("contextUsingLatest", {
                date: formatDay(latest.measuredOn, app.locale),
                weight: formatWeight(weightG, app.weightUnit),
              })
            : t("contextUsingBirth", { weight: formatWeight(weightG, app.weightUnit) })
        }`}
      />
      {context.formulaPerFeed ? (
        <Compare
          label={t("contextPerFeed")}
          actual={
            bottleAverage == null ? t("noBottleToday") : `${t("contextActual")} ${bottleAverage} ml`
          }
          published={`${t("contextPublished")} ${context.formulaPerFeed.min}–${context.formulaPerFeed.max} ml`}
          body={
            context.formulaPerFeed.era === "firstWeek"
              ? t("contextPerFeedWeek")
              : context.formulaPerFeed.era === "sixMonths"
                ? t("contextPerFeedSix")
                : t("contextPerFeedMonth")
          }
        />
      ) : null}
      {context.formulaEveryHours ? (
        <Muted>
          {t("contextInterval")}: {context.formulaEveryHours.min}–{context.formulaEveryHours.max}
          {app.locale === "ko" ? "시간" : " h"}. {t("contextIntervalBody")}
        </Muted>
      ) : null}
      {context.formulaDailyBandMl ? (
        <Muted>
          {t("contextFourMonth")}: {context.formulaDailyBandMl.min}–{context.formulaDailyBandMl.max} ml.{" "}
          {t("contextFourMonthBody")}
        </Muted>
      ) : null}
      <Muted>{t("contextFormulaOnly")}</Muted>
      <Pressable accessibilityRole="button" onPress={() => router.push("/sources")}>
        <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("contextSources")}</Text>
      </Pressable>
    </Card>
  );
}

function Compare({
  label,
  actual,
  published,
  body,
}: {
  label: string;
  actual: string;
  published: string;
  body: string;
}) {
  const colors = useColors();
  return (
    <View style={styles.compare}>
      <Text style={[styles.section, { color: colors.ink }]}>{label}</Text>
      <Text style={{ color: colors.ink, fontSize: 16, fontWeight: "700" }}>{actual}</Text>
      <Text style={{ color: colors.ink, fontSize: 16 }}>{published}</Text>
      <Muted>{body}</Muted>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { fontSize: 16, fontWeight: "800" },
  compare: { gap: 2, paddingTop: 8 },
});
