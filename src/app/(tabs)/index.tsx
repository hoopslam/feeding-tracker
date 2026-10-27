import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import { calendarDaysBetween, localDateKey, todayDateKey } from "@/domain/dates";
import { countDiaper, createDiaper, dailyDiapers } from "@/domain/diapers";
import type { DiaperKind } from "@/domain/types";
import {
  activeFeed,
  breastElapsedMs,
  endingSide,
  feedsOnDate,
  isPaused,
  lastCompletedFeed,
  pauseFeed,
  resumeFeed,
  startBreastFeed,
  stopFeed,
  summarizeFeeds,
  switchSide,
} from "@/domain/feeds";
import { feedContext } from "@/domain/ranges";
import { latestWeighIn } from "@/domain/growth";
import { dailyFeedVolume, monthlyWeightGain } from "@/domain/trends";
import { formatWeight } from "@/domain/measure";
import type { PoopColor, Side } from "@/domain/types";
import { translate } from "@/i18n";
import { formatAge, formatClock, formatDay, formatMinutes, formatSince, formatTimer } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { SyncStatusLine } from "@/ui/SyncStatus";
import { BigButton, Card, Disclaimer, Muted, Screen } from "@/ui/ui";
import { useNow } from "@/ui/useNow";
import { PoopChart, WetDiaperChart } from "@/ui/DiaperCharts";
import { GainChart, VolumeChart } from "@/ui/TrendCharts";
import { WeightChart } from "@/ui/WeightChart";

export default function HomeScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const baby = app.baby;
  const now = useNow(true);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const active = activeFeed(app.feeds);
  const last = lastCompletedFeed(app.feeds);
  const today = todayDateKey(new Date(now));
  const todayFeeds = feedsOnDate(app.feeds, today);
  const summary = summarizeFeeds(todayFeeds, now);

  if (!baby) return null;

  const ageDays = Math.max(0, calendarDaysBetween(baby.birthDate, today));
  const latest = latestWeighIn(app.weights);
  const weightG = latest?.weightG ?? baby.birthWeightG;
  const context = feedContext(ageDays, weightG);
  const volumeDays = dailyFeedVolume({
    feeds: app.feeds,
    birthDate: baby.birthDate,
    birthWeightG: baby.birthWeightG,
    weights: app.weights,
    today,
    window: "14",
    nowMs: now,
  });
  const monthGains = monthlyWeightGain({
    birthDate: baby.birthDate,
    birthWeightG: baby.birthWeightG,
    sex: baby.sex,
    weights: app.weights,
    today,
  });
  const diaperDays = dailyDiapers({
    diapers: app.diapers,
    birthDate: baby.birthDate,
    today,
    days: 14,
  });
  const todayDiapers = app.diapers
    .filter((row) => localDateKey(row.at) === today)
    .sort((a, b) => b.at.localeCompare(a.at));
  const todayCounts = todayDiapers.reduce(
    (sum, row) => {
      const count = countDiaper(row.kind);
      return { wet: sum.wet + count.wet, poop: sum.poop + count.poop };
    },
    { wet: 0, poop: 0 },
  );
  const logDiaper = async (kind: DiaperKind) => {
    const nowIso = new Date().toISOString();
    const row = createDiaper({
      id: createId(),
      householdId: app.householdId,
      babyId: baby.id,
      kind,
      atIso: nowIso,
      nowIso,
    });
    await app.persistDiaper(row);
    router.push(`/diaper/${row.id}`);
  };
  const diaperButtons = (
    <View style={styles.row}>
      <View style={styles.grow}>
        <BigButton label={t("pee")} background={colors.primaryStrong} color={colors.onAccent} onPress={() => void logDiaper("pee")} />
      </View>
      <View style={styles.grow}>
        <BigButton label={t("poop")} background={colors.changeStrong} color={colors.onAccent} onPress={() => void logDiaper("poop")} />
      </View>
      <View style={styles.grow}>
        <BigButton label={t("both")} background={colors.bottleStrong} color={colors.onAccent} onPress={() => void logDiaper("both")} />
      </View>
    </View>
  );
  const bottles = todayFeeds.filter((feed) => feed.kind === "bottle" && feed.bottleMl);
  const bottleAverage =
    bottles.length > 0
      ? Math.round(bottles.reduce((sum, feed) => sum + (feed.bottleMl ?? 0), 0) / bottles.length)
      : null;

  const start = async (side: Side) => {
    if (active) {
      const nowIso = new Date().toISOString();
      const next =
        !isPaused(active) && endingSide(active) !== side ? switchSide(active, nowIso) : active;
      if (next !== active) await app.persistFeed(next);
      router.push(`/feed/${active.id}`);
      return;
    }
    const nowIso = new Date().toISOString();
    const feed = startBreastFeed({
      id: createId(),
      householdId: app.householdId,
      babyId: baby.id,
      side,
      nowIso,
    });
    await app.persistFeed(feed);
    router.push(`/feed/${feed.id}`);
  };

  const sideLabel =
    last == null
      ? t("noFeedsYet")
      : last.kind === "bottle"
        ? t("lastWasBottle")
        : endingSide(last) === "right"
          ? t("endedRight")
          : t("endedLeft");

  const actions = active ? (
    <View style={styles.dock}>
      <Pressable accessibilityRole="button" onPress={() => router.push(`/feed/${active.id}`)}>
        <Text style={[styles.timer, { color: colors.ink }]}>
          {formatTimer(breastElapsedMs(active, now))}
        </Text>
        <Muted>{isPaused(active) ? t("paused") : t("inProgress")}</Muted>
      </Pressable>
      {isPaused(active) ? (
        <BigButton
          label={t("resume")}
          background={colors.feedStrong}
          color={colors.onAccent}
          onPress={() =>
            void app.persistFeed(resumeFeed(active, endingSide(active) ?? "left", new Date().toISOString()))
          }
        />
      ) : (
        <View style={styles.row}>
          <View style={styles.grow}>
            <BigButton
              label={t("switchSide")}
              background={endingSide(active) === "left" ? colors.changeStrong : colors.feedStrong}
              color={colors.onAccent}
              onPress={() => void app.persistFeed(switchSide(active, new Date().toISOString()))}
            />
          </View>
          <View style={styles.grow}>
            <BigButton
              label={t("pause")}
              background={colors.card}
              color={colors.ink}
              onPress={() => void app.persistFeed(pauseFeed(active, new Date().toISOString()))}
            />
          </View>
        </View>
      )}
      <BigButton
        label={t("stopSave")}
        background={colors.primaryStrong}
        color={colors.onAccent}
        onPress={() => void app.persistFeed(stopFeed(active, new Date().toISOString()))}
      />
      {diaperButtons}
    </View>
  ) : (
    <View style={styles.dock}>
      <View style={styles.row}>
        <View style={styles.grow}>
          <BigButton label={t("left")} background={colors.feedStrong} color={colors.onAccent} onPress={() => void start("left")} />
        </View>
        <View style={styles.grow}>
          <BigButton label={t("right")} background={colors.changeStrong} color={colors.onAccent} onPress={() => void start("right")} />
        </View>
      </View>
      <BigButton
        label={t("bottle")}
        background={colors.bottleStrong}
        color={colors.onAccent}
        onPress={() => router.push("/bottle")}
      />
      {diaperButtons}
      <Pressable accessibilityRole="button" onPress={() => router.push("/feed/new")} style={styles.link}>
        <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("addPast")}</Text>
      </Pressable>
    </View>
  );

  return (
    <Screen>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.primaryStrong}
            colors={[colors.primaryStrong]}
            onRefresh={() => {
              setRefreshing(true);
              void app.syncNow().finally(() => setRefreshing(false));
            }}
          />
        }
      >
        {actions}
        <View style={styles.header}>
          <View style={styles.grow}>
            <Text style={[styles.name, { color: colors.ink }]}>{baby.name}</Text>
            <Muted>{formatAge(ageDays, app.locale)}</Muted>
            <SyncStatusLine />
          </View>
          <Pressable accessibilityRole="button" onPress={() => router.push("/settings")} style={styles.link}>
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("settings")}</Text>
          </Pressable>
        </View>

        <Card>
          <Muted>{t("homeLastFeed")}</Muted>
          {last?.endedAt ? (
            <>
              <Text style={[styles.since, { color: colors.ink }]}>
                {formatSince(now - Date.parse(last.endedAt), app.locale)}
              </Text>
              <Text style={[styles.side, { color: colors.ink }]}>
                {sideLabel}
                {last.kind === "bottle" && last.bottleMl ? ` · ${last.bottleMl} ml` : ""}
              </Text>
              <Muted>
                {formatClock(last.endedAt, app.locale)}
              </Muted>
            </>
          ) : (
            <Text style={[styles.since, { color: colors.ink }]}>{t("noFeedsYet")}</Text>
          )}
        </Card>

        <Card>
          <Muted>{t("today")}</Muted>
          <Text style={[styles.stat, { color: colors.ink }]}>
            {t("feedsToday")} {t("countUnit", { count: summary.feedCount })}
          </Text>
          <Text style={[styles.stat, { color: colors.ink }]}>
            {t("breastToday")} {formatMinutes(summary.breastMinutes, app.locale)} · {t("left")}{" "}
            {formatMinutes(summary.leftMinutes, app.locale)} · {t("right")}{" "}
            {formatMinutes(summary.rightMinutes, app.locale)}
          </Text>
          <Text style={[styles.stat, { color: colors.ink }]}>
            {t("bottleToday")} {summary.bottleMl} ml
          </Text>
          <Text style={[styles.stat, { color: colors.ink }]}>
            {t("wetCount", { count: todayCounts.wet })} · {t("poopCount", { count: todayCounts.poop })}
          </Text>
          {todayDiapers.map((row) => (
            <Pressable
              key={row.id}
              accessibilityRole="button"
              onPress={() => router.push(`/diaper/${row.id}`)}
              style={styles.diaperRow}
            >
              <Text style={{ color: colors.ink, fontWeight: "700" }}>{formatClock(row.at, app.locale)}</Text>
              <Text style={{ color: colors.muted, flex: 1 }}>
                {t(row.kind)}
                {row.poopColor ? ` · ${t(COLOR_KEY[row.poopColor])}` : ""}
                {row.note ? ` · ${row.note}` : ""}
              </Text>
            </Pressable>
          ))}
        </Card>

        <Pressable accessibilityRole="button" onPress={() => router.navigate("/growth")}>
          <Card>
            <Text style={[styles.section, { color: colors.ink }]}>{t("chartTitle")}</Text>
            <WeightChart
              locale={app.locale}
              sex={baby.sex}
              birthDate={baby.birthDate}
              birthWeightG={baby.birthWeightG}
              weights={app.weights}
              height={168}
            />
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("chartOpen")}</Text>
          </Card>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.navigate("/growth")}>
          <Card>
            <Text style={[styles.section, { color: colors.ink }]}>{t("volumeTitle")}</Text>
            <VolumeChart days={volumeDays} locale={app.locale} compact />
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("chartOpen")}</Text>
          </Card>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.navigate("/growth")}>
          <Card>
            <Text style={[styles.section, { color: colors.ink }]}>{t("wetChartTitle")}</Text>
            <WetDiaperChart days={diaperDays} locale={app.locale} compact />
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("chartOpen")}</Text>
          </Card>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.navigate("/growth")}>
          <Card>
            <Text style={[styles.section, { color: colors.ink }]}>{t("poopChartTitle")}</Text>
            <PoopChart days={diaperDays} locale={app.locale} compact />
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("chartOpen")}</Text>
          </Card>
        </Pressable>

        <Pressable accessibilityRole="button" onPress={() => router.navigate("/growth")}>
          <Card>
            <Text style={[styles.section, { color: colors.ink }]}>{t("gainChartTitle")}</Text>
            <GainChart months={monthGains} locale={app.locale} compact />
            <Text style={{ color: colors.primaryStrong, fontWeight: "700" }}>{t("chartOpen")}</Text>
          </Card>
        </Pressable>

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
                bottleAverage == null
                  ? t("noBottleToday")
                  : `${t("contextActual")} ${bottleAverage} ml`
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
        <Disclaimer text={t("disclaimerFull")} />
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
  content: { padding: 20, gap: 14, paddingBottom: 24 },
  header: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 28, lineHeight: 34, fontWeight: "800" },
  since: { fontSize: 32, lineHeight: 38, fontWeight: "800" },
  side: { fontSize: 18, fontWeight: "700" },
  stat: { fontSize: 16, lineHeight: 24, fontWeight: "600" },
  section: { fontSize: 16, fontWeight: "800" },
  compare: { gap: 2, paddingTop: 8 },
  dock: { gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
  timer: { fontSize: 40, lineHeight: 46, fontWeight: "800", fontVariant: ["tabular-nums"] },
  link: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  diaperRow: { minHeight: 44, flexDirection: "row", alignItems: "center", gap: 12 },
});
