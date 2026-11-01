import { useRouter } from "expo-router";
import { useEffect, useState, type ReactNode } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";

import { localDateKey, todayDateKey, calendarDaysBetween } from "@/domain/dates";
import {
  activeFeed,
  breastElapsedMs,
  endingSide,
  isPaused,
  lastCompletedFeed,
  pauseFeed,
  resumeFeed,
  sideTotalsMs,
  stopFeed,
  suggestedNextSide,
  summarizeFeeds,
  switchSide,
} from "@/domain/feeds";
import { latestWeightDelta } from "@/domain/growth";
import { describePercentile, zScore } from "@/domain/lms";
import { formatWeight } from "@/domain/measure";
import type { Diaper, Feed, PoopColor, WeightUnit } from "@/domain/types";
import { weightForAgeLms } from "@/domain/who";
import { translate } from "@/i18n";
import { formatAge, formatClock, formatDay, formatMinutes, formatSince, formatTimer, percentileCopy } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { clearDiaperToast, subscribeDiaperToast, type DiaperToast } from "@/ui/diaperToast";
import { BottleIcon, DiaperIcon, DiaperKindMarks, DirtyIcon, GearIcon, WetIcon } from "@/ui/icons";
import { tapHaptic } from "@/ui/haptics";
import { useColors } from "@/ui/theme";
import { Card, Disclaimer, Muted, Screen } from "@/ui/ui";
import { dataStamp, usePagedDiapers, usePagedFeeds, useTodayLog } from "@/ui/useHomeLog";
import { useNow } from "@/ui/useNow";
import { WeightChart } from "@/ui/WeightChart";

export default function HomeScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<DiaperToast | null>(null);
  const baby = app.baby;
  const active = activeFeed(app.feeds);
  const now = useNow(active != null);
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const babyId = baby?.id ?? "";
  const stamp = `${dataStamp(app.feeds)}|${dataStamp(app.diapers)}`;
  const today = todayDateKey(new Date(now));
  const pagedFeeds = usePagedFeeds(babyId, stamp);
  const pagedDiapers = usePagedDiapers(babyId, stamp);
  const todayLog = useTodayLog(babyId, today, stamp);

  useEffect(() => subscribeDiaperToast(setToast), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => clearDiaperToast(), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!baby) return null;

  const ageDays = Math.max(0, calendarDaysBetween(baby.birthDate, today));
  const last = lastCompletedFeed(app.feeds);
  const nextSide = suggestedNextSide(app.feeds);
  const summary = summarizeFeeds(todayLog.feeds, now);
  const weight = latestWeightDelta(baby.birthWeightG, baby.birthDate, app.weights);
  const weightAge = calendarDaysBetween(baby.birthDate, weight.measuredOn);
  const lms = weightAge >= 0 && weightAge <= 730 ? weightForAgeLms(baby.sex, weightAge) : null;
  const percentile = lms ? describePercentile(zScore(lms, weight.latestG / 1000)) : null;
  const signed = signedWeight(weight.deltaG, app.weightUnit);
  const sideLabel =
    last == null
      ? t("noFeedsYet")
      : last.kind === "bottle"
        ? t("lastWasBottle")
        : endingSide(last) === "right"
          ? t("endedRight")
          : t("endedLeft");

  return (
    <Screen>
      <View style={styles.column}>
        <View style={styles.header}>
          <View style={styles.grow}>
            <Text style={[styles.name, { color: colors.ink }]}>{baby.name}</Text>
            <Muted>{formatAge(ageDays, app.locale)}</Muted>
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("settings")}
            onPress={() => {
              tapHaptic();
              router.push("/settings");
            }}
            style={[styles.iconButton, { borderColor: colors.line, backgroundColor: colors.card }]}
          >
            <GearIcon color={colors.ink} />
          </Pressable>
        </View>

        {active ? (
          <View style={styles.timerWrap}>
            <Card style={styles.timerCard}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("inProgress")}
                onPress={() => router.push(`/feed/${active.id}`)}
                style={styles.timerTop}
              >
                <Text style={[styles.timer, { color: colors.ink }]}>{formatTimer(breastElapsedMs(active, now))}</Text>
                <Text
                  style={[
                    styles.timerSide,
                    { color: endingSide(active) === "right" ? colors.change : colors.feed },
                  ]}
                >
                  {endingSide(active) === "right" ? t("right") : t("left")}
                  {isPaused(active) ? ` · ${t("paused")}` : ""}
                </Text>
              </Pressable>
              <View style={styles.timerActions}>
                {isPaused(active) ? (
                  <MiniButton
                    label={t("resume")}
                    background={colors.feed}
                    color={colors.onAccent}
                    border={colors.line}
                    onPress={() =>
                      void app.persistFeed(resumeFeed(active, endingSide(active) ?? "left", new Date().toISOString()))
                    }
                  />
                ) : (
                  <>
                    <MiniButton
                      label={t("switchSide")}
                      background={endingSide(active) === "left" ? colors.change : colors.feed}
                      color={colors.onAccent}
                      border={colors.line}
                      onPress={() => void app.persistFeed(switchSide(active, new Date().toISOString()))}
                    />
                    <MiniButton
                      label={t("pause")}
                      background={colors.card}
                      color={colors.ink}
                      border={colors.line}
                      onPress={() => void app.persistFeed(pauseFeed(active, new Date().toISOString()))}
                    />
                  </>
                )}
                <MiniButton
                  label={t("stopSave")}
                  background={colors.primary}
                  color={colors.onAccent}
                  border={colors.line}
                  onPress={() => void app.persistFeed(stopFeed(active, new Date().toISOString()))}
                />
              </View>
            </Card>
          </View>
        ) : null}

        <ScrollView
          style={styles.grow}
          contentContainerStyle={styles.content}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              tintColor={colors.primary}
              colors={[colors.primary]}
              onRefresh={() => {
                setRefreshing(true);
                void app.syncNow().finally(() => setRefreshing(false));
              }}
            />
          }
        >
          <View style={styles.tiles}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("homeFeed")}
              onPress={() => {
                tapHaptic();
                if (active) router.push(`/feed/${active.id}`);
                else router.push("/feed/pick");
              }}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: colors.feed, borderColor: colors.line, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <BottleIcon color={colors.feedStrong} size={52} />
              <Text style={[styles.tileLabel, { color: colors.feedStrong }]}>{t("homeFeed")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("homeChange")}
              onPress={() => {
                tapHaptic();
                router.push("/diaper/pick");
              }}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: colors.change, borderColor: colors.line, opacity: pressed ? 0.9 : 1 },
              ]}
            >
              <DiaperIcon color={colors.changeStrong} size={52} />
              <Text style={[styles.tileLabel, { color: colors.changeStrong }]}>{t("homeChange")}</Text>
            </Pressable>
          </View>

          <Card>
            <Muted>{t("today")}</Muted>
            <View style={styles.countStrip}>
              <WetIcon color={colors.primary} size={18} />
              <Text style={[styles.stat, { color: colors.ink }]}>{t("wetCount", { count: todayLog.counts.wet })}</Text>
              <DirtyIcon color={colors.change} size={18} />
              <Text style={[styles.stat, { color: colors.ink }]}>{t("poopCount", { count: todayLog.counts.poop })}</Text>
            </View>
            {pagedDiapers.rows.length === 0 ? <Muted>{t("noDiapersYet")}</Muted> : null}
            {pagedDiapers.rows.map((row) => (
              <LogRow
                key={row.id}
                when={whenLabel(row.at, today, app.locale)}
                detail={diaperDetail(row, t)}
                icon={<DiaperKindMarks kind={row.kind} color={row.kind === "poop" ? colors.change : colors.primary} size={18} />}
                onPress={() => router.push(`/diaper/${row.id}`)}
              />
            ))}
            {pagedDiapers.hasMore ? <ShowMore label={t("showMore")} onPress={pagedDiapers.showMore} /> : null}
          </Card>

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
                <Muted>{formatClock(last.endedAt, app.locale)}</Muted>
              </>
            ) : (
              <Text style={[styles.since, { color: colors.ink }]}>{t("noFeedsYet")}</Text>
            )}
            {nextSide ? (
              <Text
                style={[
                  styles.next,
                  { color: nextSide === "right" ? colors.change : colors.feed },
                ]}
              >
                {t("nextSide", { side: t(nextSide) })}
              </Text>
            ) : null}
          </Card>

          <Card>
            <Muted>{t("today")}</Muted>
            <Text style={[styles.stat, { color: colors.ink }]}>
              {t("feedsToday")} {t("countUnit", { count: summary.feedCount })}
            </Text>
            <Text style={[styles.stat, { color: colors.ink }]}>
              {t("bottleToday")} {summary.bottleMl} ml
            </Text>
            <Text style={[styles.stat, { color: colors.ink }]}>
              {t("breastToday")} {formatMinutes(summary.breastMinutes, app.locale)} · {t("left")}{" "}
              {formatMinutes(summary.leftMinutes, app.locale)} · {t("right")}{" "}
              {formatMinutes(summary.rightMinutes, app.locale)}
            </Text>
            {pagedFeeds.rows.map((feed) => (
              <LogRow
                key={feed.id}
                when={whenLabel(feed.startedAt, today, app.locale)}
                detail={feed.endedAt == null ? t("inProgress") : feedDetail(feed, now, app.locale, t)}
                onPress={() => router.push(`/feed/${feed.id}`)}
              />
            ))}
            {pagedFeeds.hasMore ? <ShowMore label={t("showMore")} onPress={pagedFeeds.showMore} /> : null}
          </Card>

          <Card>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate("/growth")}
              style={styles.weightTap}
            >
              <Text style={[styles.weight, { color: colors.ink }]}>
                {formatWeight(weight.latestG, app.weightUnit)}
              </Text>
              <Muted>{formatDay(weight.measuredOn, app.locale)}</Muted>
              <Text style={[styles.gain, { color: colors.growth }]}>
                {weight.basis === "previous" && weight.previousOn
                  ? t("gainSinceWeighIn", {
                      amount: signed,
                      date: formatDay(weight.previousOn, app.locale),
                    })
                  : t("gainSinceBirth", { amount: signed })}
              </Text>
              {percentile ? (
                <Text style={{ color: colors.ink, fontWeight: "700" }}>{percentileCopy(app.locale, percentile)}</Text>
              ) : null}
              <View pointerEvents="none">
                <WeightChart
                  locale={app.locale}
                  sex={baby.sex}
                  birthDate={baby.birthDate}
                  birthWeightG={baby.birthWeightG}
                  weights={app.weights}
                  height={120}
                  compact
                  weightUnit={app.weightUnit}
                />
              </View>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tapHaptic();
                router.push("/weight/new");
              }}
              style={({ pressed }) => [
                styles.addWeight,
                { backgroundColor: colors.growth, opacity: pressed ? 0.88 : 1 },
              ]}
            >
              <Text style={{ color: colors.onAccent, fontWeight: "800", fontSize: 16 }}>{t("homeAddWeight")}</Text>
            </Pressable>
          </Card>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.navigate({ pathname: "/growth", params: { focus: "compare" } })}
            style={[styles.compareLink, { backgroundColor: colors.card, borderColor: colors.line }]}
          >
            <Text style={[styles.compareText, { color: colors.ink }]}>{t("howTodayCompares")}</Text>
            <Text style={{ color: colors.primary, fontSize: 22, fontWeight: "700" }}>›</Text>
          </Pressable>
          <Disclaimer text={t("disclaimerFull")} />
        </ScrollView>

        {toast ? (
          <View style={[styles.toast, { backgroundColor: colors.card, borderColor: colors.line }]}>
            <Text style={{ color: colors.ink, fontWeight: "700", flex: 1 }}>{t("changeSaved")}</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tapHaptic();
                const id = toast.diaperId;
                clearDiaperToast();
                void app.removeDiaper(id);
              }}
              style={styles.toastAction}
            >
              <Text style={{ color: colors.primary, fontWeight: "800" }}>{t("undo")}</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                tapHaptic();
                const id = toast.diaperId;
                clearDiaperToast();
                router.push(`/diaper/${id}`);
              }}
              style={styles.toastAction}
            >
              <Text style={{ color: colors.primary, fontWeight: "800" }}>{t("edit")}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function MiniButton({
  label,
  background,
  color,
  border,
  onPress,
}: {
  label: string;
  background: string;
  color: string;
  border: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={({ pressed }) => [
        styles.mini,
        { backgroundColor: background, borderColor: border, opacity: pressed ? 0.86 : 1 },
      ]}
    >
      <Text style={[styles.miniText, { color }]} numberOfLines={2}>
        {label}
      </Text>
    </Pressable>
  );
}

function ShowMore({ label, onPress }: { label: string; onPress: () => void }) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={styles.showMore}
    >
      <Text style={{ color: colors.primary, fontWeight: "800", fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

function LogRow({
  when,
  detail,
  icon,
  onPress,
}: {
  when: string;
  detail: string;
  icon?: ReactNode;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={[styles.row, { borderColor: colors.line }]}>
      <Text style={{ color: colors.ink, fontWeight: "700" }}>{when}</Text>
      {icon}
      <Text style={{ color: colors.muted, flex: 1 }} numberOfLines={2}>
        {detail}
      </Text>
    </Pressable>
  );
}

function whenLabel(iso: string, today: string, locale: Parameters<typeof formatClock>[1]): string {
  const day = localDateKey(iso);
  const clock = formatClock(iso, locale);
  if (day === today) return clock;
  return `${formatDay(day, locale)} · ${clock}`;
}

function diaperDetail(row: Diaper, t: (key: Parameters<typeof translate>[1]) => string): string {
  const parts = [t(row.kind)];
  if (row.poopColor) parts.push(t(COLOR_KEY[row.poopColor]));
  if (row.note) parts.push(row.note);
  return parts.join(" · ");
}

function feedDetail(
  feed: Feed,
  now: number,
  locale: Parameters<typeof formatMinutes>[1],
  t: (key: Parameters<typeof translate>[1]) => string,
): string {
  if (feed.kind === "bottle") {
    return `${t("bottle")} ${feed.bottleMl ?? 0} ml · ${feed.bottleContents === "formula" ? t("formula") : t("breastMilk")}`;
  }
  const totals = sideTotalsMs(feed, now);
  return `${t("left")} ${formatMinutes(totals.left / 60_000, locale)} · ${t("right")} ${formatMinutes(
    totals.right / 60_000,
    locale,
  )} · ${formatMinutes(breastElapsedMs(feed, now) / 60_000, locale)}`;
}

function signedWeight(deltaG: number, unit: WeightUnit): string {
  const sign = deltaG > 0 ? "+" : deltaG < 0 ? "−" : "";
  return `${sign}${formatWeight(Math.abs(deltaG), unit)}`;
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
  column: { flex: 1 },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
  },
  name: { fontSize: 28, lineHeight: 34, fontWeight: "800" },
  grow: { flex: 1 },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  timerWrap: { paddingHorizontal: 20, paddingBottom: 4 },
  timerCard: { padding: 12, gap: 8, minHeight: 120 },
  timerTop: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", minHeight: 36 },
  timer: { fontSize: 32, lineHeight: 38, fontWeight: "800", fontVariant: ["tabular-nums"] },
  timerSide: { fontSize: 18, fontWeight: "800" },
  timerActions: { flexDirection: "row", gap: 8 },
  mini: {
    flex: 1,
    minHeight: 40,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  miniText: { fontSize: 13, lineHeight: 16, fontWeight: "800", textAlign: "center" },
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 28, gap: 14 },
  tiles: { flexDirection: "row", gap: 12 },
  tile: {
    flex: 1,
    minHeight: 128,
    borderRadius: 22,
    borderWidth: 1,
    padding: 16,
    justifyContent: "space-between",
  },
  tileLabel: { fontSize: 22, fontWeight: "800" },
  countStrip: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  stat: { fontSize: 16, lineHeight: 24, fontWeight: "700" },
  since: { fontSize: 32, lineHeight: 38, fontWeight: "800" },
  side: { fontSize: 18, fontWeight: "700" },
  next: { fontSize: 16, fontWeight: "800", marginTop: 2 },
  row: {
    minHeight: 48,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 6,
  },
  showMore: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  weightTap: { gap: 4 },
  weight: { fontSize: 32, lineHeight: 38, fontWeight: "800" },
  gain: { fontSize: 16, fontWeight: "800" },
  addWeight: { minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", marginTop: 4 },
  compareLink: {
    minHeight: 56,
    borderRadius: 18,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  compareText: { fontSize: 16, fontWeight: "800", flex: 1 },
  toast: {
    position: "absolute",
    left: 16,
    right: 16,
    bottom: 12,
    borderWidth: 1,
    borderRadius: 16,
    minHeight: 52,
    paddingLeft: 16,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  toastAction: { minHeight: 44, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
});
