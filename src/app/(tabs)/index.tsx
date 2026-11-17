import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FlatList, Pressable, RefreshControl, StyleSheet, TextInput, View } from "react-native";

import { createId } from "@/data/id";
import { todayDateKey, calendarDaysBetween } from "@/domain/dates";
import { createDiaper } from "@/domain/diapers";
import {
  activeFeed,
  breastElapsedMs,
  endingSide,
  latestBottleDefaults,
  openBottle,
  startBottleFeed,
  startBreastFeed,
  stopFeed,
} from "@/domain/feeds";
import { latestWeightDelta } from "@/domain/growth";
import { activeSleep, startSleep } from "@/domain/sleep";
import { describePercentile, zScore } from "@/domain/lms";
import { formatWeight } from "@/domain/measure";
import type { BottleContents, DiaperKind, Side, WeightUnit } from "@/domain/types";
import { weightForAgeLms } from "@/domain/who";
import { translate } from "@/i18n";
import { formatAge, formatDay, formatTimer, percentileCopy } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { clearDiaperToast, showDiaperToast, subscribeDiaperToast, type DiaperToast } from "@/ui/diaperToast";
import { ActivityRow, activityLayouts } from "@/ui/ActivityRow";
import { BottleIcon, DiaperIcon, SleepIcon } from "@/ui/icons";
import { tapHaptic } from "@/ui/haptics";
import { useColors } from "@/ui/theme";
import { Card, Disclaimer, Muted, Screen, Text } from "@/ui/ui";
import { dataStamp, useRecentActivity, type ActivityItem } from "@/ui/useHomeLog";
import { WeekChart } from "@/ui/WeekCharts";
import { useCoarseNow, useNow } from "@/ui/useNow";
import { WeightChart } from "@/ui/WeightChart";

export default function HomeScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const [toast, setToast] = useState<DiaperToast | null>(null);
  const [tab, setTab] = useState<"feed" | "change" | "sleep">("feed");
  const [chooser, setChooser] = useState(false);
  const [mlDraft, setMlDraft] = useState("");
  const [breastHold, setBreastHold] = useState<ReturnType<typeof startBreastFeed> | null>(null);
  const busy = useRef(false);
  const baby = app.baby;
  const active = activeFeed(app.feeds);
  const breast = breastHold ?? active;
  const bottle = openBottle(app.feeds);
  const openSleep = activeSleep(app.sleeps);
  const ticking = useNow(breast != null || openSleep != null || bottle != null);
  const coarse = useCoarseNow();
  const now = breast != null || openSleep != null || bottle != null ? ticking : coarse;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const babyId = baby?.id ?? "";
  useEffect(() => {
    if (breastHold && active?.id === breastHold.id) setBreastHold(null);
  }, [active, breastHold]);
  const bottleId = bottle?.id ?? "";
  useEffect(() => {
    if (!bottleId) return;
    setMlDraft(String(latestBottleDefaults(app.feeds).ml));
  }, [bottleId]);
  const stamp = `${dataStamp(app.feeds)}|${dataStamp(app.diapers)}|${dataStamp(app.sleeps)}`;
  const today = todayDateKey(new Date(now));
  const activity = useRecentActivity(babyId, tab, stamp);
  const layouts = useMemo(() => activityLayouts(activity.map((item) => item.at), true), [activity]);
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const renderActivity = useCallback(
    ({ item, index }: { item: ActivityItem; index: number }) => (
      <ActivityRow
        item={item}
        today={today}
        now={now}
        locale={app.locale}
        onOpen={openRow}
        newerAt={activity[index - 1]?.at}
        gaps
        gapKind={tab === "change" ? "change" : tab}
      />
    ),
    [activity, app.locale, now, openRow, tab, today],
  );
  useEffect(() => {
    void app.getSetting("homeTab").then((value) => {
      if (value === "feed" || value === "change" || value === "sleep") setTab(value);
    });
  }, [app]);

  useEffect(() => subscribeDiaperToast(setToast), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => clearDiaperToast(), 4500);
    return () => clearTimeout(timer);
  }, [toast]);

  if (!baby) return null;

  const ageDays = Math.max(0, calendarDaysBetween(baby.birthDate, today));
  const weight = latestWeightDelta(baby.birthWeightG, baby.birthDate, app.weights);
  const weightAge = calendarDaysBetween(baby.birthDate, weight.measuredOn);
  const lms = weightAge >= 0 && weightAge <= 730 ? weightForAgeLms(baby.sex, weightAge) : null;
  const percentile = lms ? describePercentile(zScore(lms, weight.latestG / 1000)) : null;
  const signed = signedWeight(weight.deltaG, app.weightUnit);
  const endedSleep = (nowIso: string) => {
    if (!openSleep || Date.parse(nowIso) < Date.parse(openSleep.startedAt)) return [];
    return [{ kind: "sleep" as const, row: { ...openSleep, endedAt: nowIso, updatedAt: nowIso } }];
  };

  const startSide = async (side: Side) => {
    if (busy.current || active) return;
    busy.current = true;
    tapHaptic();
    setChooser(false);
    try {
      const nowIso = new Date().toISOString();
      const feed = startBreastFeed({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        side,
        nowIso,
      });
      await app.persistBatch([...endedSleep(nowIso), { kind: "feed", row: feed }]);
    } finally {
      busy.current = false;
    }
  };

  const startBottle = async () => {
    if (busy.current) return;
    busy.current = true;
    tapHaptic();
    setChooser(false);
    try {
      if (openBottle(app.feeds)) return;
      const nowIso = new Date().toISOString();
      const feed = startBottleFeed({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        nowIso,
        ml: latestBottleDefaults(app.feeds).ml,
        contents: "formula",
      });
      await app.persistBatch([...endedSleep(nowIso), { kind: "feed", row: feed }]);
    } finally {
      busy.current = false;
    }
  };

  const saveChange = async (kind: DiaperKind) => {
    if (busy.current) return;
    busy.current = true;
    tapHaptic();
    setChooser(false);
    try {
      const nowIso = new Date().toISOString();
      const row = createDiaper({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        kind,
        atIso: nowIso,
        nowIso,
      });
      await app.persistBatch([...endedSleep(nowIso), { kind: "diaper", row }]);
      showDiaperToast(row.id);
    } finally {
      busy.current = false;
    }
  };

  const setBottleContents = async (contents: BottleContents) => {
    const bottle = openBottle(app.feeds);
    if (!bottle || bottle.bottleContents === contents) return;
    const nowIso = new Date().toISOString();
    await app.persistFeed({ ...bottle, bottleContents: contents, updatedAt: nowIso });
  };

  const saveBottle = async () => {
    const bottle = openBottle(app.feeds);
    const ml = Math.round(Number(mlDraft));
    if (!bottle || !Number.isFinite(ml) || ml < 1 || ml > 500) return;
    const nowIso = new Date().toISOString();
    if (Date.parse(nowIso) < Date.parse(bottle.startedAt)) return;
    tapHaptic();
    await app.persistFeed({
      ...bottle,
      endedAt: nowIso,
      bottleMl: ml,
      bottleContents: bottle.bottleContents ?? "formula",
      updatedAt: nowIso,
    });
  };

  const switchBreast = async () => {
    if (busy.current || !active) return;
    const side = endingSide(active);
    if (side == null) return;
    busy.current = true;
    tapHaptic();
    try {
      const nowIso = new Date().toISOString();
      if (Date.parse(nowIso) < Date.parse(active.startedAt)) return;
      const next = startBreastFeed({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        side: side === "left" ? "right" : "left",
        nowIso,
      });
      setBreastHold(next);
      await app.persistFeed(stopFeed(active, nowIso));
      await app.persistFeed(next);
    } finally {
      busy.current = false;
    }
  };

  const stopSleepNow = async () => {
    if (!openSleep) return;
    const nowIso = new Date().toISOString();
    if (Date.parse(nowIso) < Date.parse(openSleep.startedAt)) return;
    tapHaptic();
    await app.persistSleep({ ...openSleep, endedAt: nowIso, updatedAt: nowIso });
  };

  const startSleepNow = async () => {
    if (busy.current || openSleep) return;
    busy.current = true;
    tapHaptic();
    try {
      const nowIso = new Date().toISOString();
      const row = startSleep({ id: createId(), householdId: app.householdId, babyId: baby.id, nowIso });
      const ended: import("@/data/repository").SessionWrite[] = [];
      if (active) {
        const stopped = stopFeed(active, nowIso);
        if (stopped.endedAt) ended.push({ kind: "feed", row: stopped });
      }
      if (bottle && Date.parse(nowIso) >= Date.parse(bottle.startedAt)) {
        const typed = Math.round(Number(mlDraft));
        const ml = typed >= 1 && typed <= 500 ? typed : bottle.bottleMl ?? 90;
        ended.push({
          kind: "feed",
          row: { ...bottle, endedAt: nowIso, bottleMl: ml, bottleContents: bottle.bottleContents ?? "formula", updatedAt: nowIso },
        });
      }
      await app.persistBatch([...ended, { kind: "sleep", row }]);
    } finally {
      busy.current = false;
    }
  };

  const showTab = (value: "feed" | "change" | "sleep") => {
    tapHaptic();
    setChooser(false);
    setTab(value);
    void app.setSetting("homeTab", value);
  };

  return (
    <Screen padBottom={false}>
      <View style={styles.column}>
        <View style={styles.header}>
          <View style={styles.grow}>
            <Text style={[styles.name, { color: colors.ink }]}>{baby.name}</Text>
            <Muted>{formatAge(ageDays, app.locale)}</Muted>
          </View>
        </View>

        <FlatList
          style={styles.grow}
          contentContainerStyle={styles.content}
          data={activity}
          keyExtractor={activityKey}
          renderItem={renderActivity}
          getItemLayout={(_data, index) => {
            const row = layouts[index];
            return row ? { length: row.length, offset: row.offset, index } : { length: 0, offset: 0, index };
          }}
          ListHeaderComponent={
            <View style={styles.stack}>
            <View style={[styles.tabs, { borderColor: colors.line }]}>
              {([
                ["feed", t("homeFeed"), colors.feed],
                ["change", t("homeChange"), colors.diaper],
                ["sleep", t("homeSleep"), colors.sleep],
              ] as const).map(([value, label, accent]) => {
                const selected = tab === value;
                return (
                  <Pressable
                    key={value}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    accessibilityLabel={label}
                    onPress={() => showTab(value)}
                    style={[
                      styles.tab,
                      {
                        backgroundColor: selected ? accent : colors.bg,
                        borderColor: selected ? accent : colors.line,
                        borderBottomWidth: 0,
                        marginBottom: selected ? -2 : 0,
                      },
                    ]}
                  >
                    {value === "feed" ? (
                      <BottleIcon color={selected ? colors.onFill : colors.muted} size={28} />
                    ) : value === "change" ? (
                      <DiaperIcon color={selected ? colors.onFill : colors.muted} size={28} />
                    ) : (
                      <SleepIcon color={selected ? colors.onFill : colors.muted} size={28} />
                    )}
                    <Text
                      style={[styles.tileLabel, { color: selected ? colors.onFill : colors.muted }]}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      minimumFontScale={0.8}
                    >
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            {tab === "feed" && breast ? (
              <View key="breast-active" style={[styles.timerBox, { backgroundColor: colors.bg, borderColor: colors.feed }]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    if (active) router.push(`/feed/${active.id}`);
                  }}
                  style={styles.timerTap}
                >
                  <Text style={[styles.timer, { color: colors.ink }]}>{formatTimer(breastElapsedMs(breast, now))}</Text>
                  <Text style={{ color: colors.ink, fontWeight: "800", textAlign: "center" }}>
                    {endingSide(breast) === "right" ? t("right") : t("left")}
                  </Text>
                </Pressable>
                <View style={styles.choices}>
                  <ChoiceButton label={t("switchSide")} color={colors.onAccent} background={colors.feed} onPress={() => void switchBreast()} />
                  <ChoiceButton
                    label={t("homeStop")}
                    color={colors.onAccent}
                    background={colors.feed}
                    onPress={() => {
                      if (!active || busy.current) return;
                      void app.persistFeed(stopFeed(active, new Date().toISOString()));
                    }}
                  />
                </View>
              </View>
            ) : null}
            {tab === "feed" && bottle ? (
              <View style={[styles.timerBox, { backgroundColor: colors.bg, borderColor: colors.feed }]}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    const ml = Math.round(Number(mlDraft));
                    if (ml >= 1 && ml <= 500 && ml !== bottle.bottleMl) {
                      void app.persistFeed({ ...bottle, bottleMl: ml, updatedAt: new Date().toISOString() });
                    }
                    router.push(`/feed/${bottle.id}`);
                  }}
                  style={styles.timerTap}
                >
                  <Text style={[styles.timer, { color: colors.ink }]}>
                    {formatTimer(Math.max(0, now - Date.parse(bottle.startedAt)))}
                  </Text>
                </Pressable>
                <View style={styles.choices}>
                  <ChoiceButton
                    label={t("formula")}
                    color={(bottle.bottleContents ?? "formula") === "formula" ? colors.onAccent : colors.ink}
                    background={(bottle.bottleContents ?? "formula") === "formula" ? colors.feed : colors.card}
                    onPress={() => void setBottleContents("formula")}
                  />
                  <ChoiceButton
                    label={t("breastMilk")}
                    color={bottle.bottleContents === "breast_milk" ? colors.onAccent : colors.ink}
                    background={bottle.bottleContents === "breast_milk" ? colors.feed : colors.card}
                    onPress={() => void setBottleContents("breast_milk")}
                  />
                </View>
                <View style={styles.mlRow}>
                  <TextInput
                    accessibilityLabel={t("bottleAmount")}
                    value={mlDraft}
                    onChangeText={setMlDraft}
                    keyboardType="number-pad"
                    style={[styles.mlInput, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.card }]}
                  />
                  <ChoiceButton label={t("homeStop")} color={colors.onAccent} background={colors.feed} onPress={() => void saveBottle()} />
                </View>
              </View>
            ) : null}
            {tab === "feed" && !breast && !bottle && chooser ? (
              <View style={styles.choices}>
                <ChoiceButton label={t("left")} color={colors.onAccent} background={colors.feed} onPress={() => void startSide("left")} />
                <ChoiceButton label={t("right")} color={colors.onAccent} background={colors.feed} onPress={() => void startSide("right")} />
                <ChoiceButton label={t("bottle")} color={colors.onAccent} background={colors.feed} onPress={() => void startBottle()} />
              </View>
            ) : null}
            {tab === "feed" && !breast && !bottle && !chooser ? (
              <Pressable accessibilityRole="button" onPress={() => { tapHaptic(); setChooser(true); }} style={[styles.start, { backgroundColor: colors.feed }]}>
                <Text style={[styles.startText, { color: colors.onAccent }]}>{t("homeStart")}</Text>
              </Pressable>
            ) : null}
            {tab === "change" && chooser ? (
              <View style={styles.choices}>
                <ChoiceButton label={t("pee")} color={colors.onAccent} background={colors.diaper} onPress={() => void saveChange("pee")} />
                <ChoiceButton label={t("poop")} color={colors.onAccent} background={colors.diaper} onPress={() => void saveChange("poop")} />
                <ChoiceButton label={t("mixed")} color={colors.onAccent} background={colors.diaper} onPress={() => void saveChange("both")} />
              </View>
            ) : null}
            {tab === "change" && !chooser ? (
              <Pressable accessibilityRole="button" onPress={() => { tapHaptic(); setChooser(true); }} style={[styles.start, { backgroundColor: colors.diaper }]}>
                <Text style={[styles.startText, { color: colors.onAccent }]}>{t("homeLog")}</Text>
              </Pressable>
            ) : null}
            {tab === "sleep" && openSleep ? (
              <View style={[styles.timerBox, { backgroundColor: colors.bg, borderColor: colors.sleep }]}>
                <Pressable accessibilityRole="button" onPress={() => router.push(`/sleep/${openSleep.id}`)} style={styles.timerTap}>
                  <Text style={[styles.timer, { color: colors.ink }]}>
                    {formatTimer(Math.max(0, now - Date.parse(openSleep.startedAt)))}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => void stopSleepNow()} style={[styles.start, { backgroundColor: colors.sleep, alignSelf: "stretch" }]}>
                  <Text style={[styles.startText, { color: colors.onAccent }]}>{t("homeStop")}</Text>
                </Pressable>
              </View>
            ) : null}
            {tab === "sleep" && !openSleep ? (
              <Pressable accessibilityRole="button" onPress={() => void startSleepNow()} style={[styles.start, { backgroundColor: colors.sleep }]}>
                <Text style={[styles.startText, { color: colors.onAccent }]}>{t("homeStart")}</Text>
              </Pressable>
            ) : null}
            {tab !== "feed" && breast ? (
              <Pressable accessibilityRole="button" onPress={() => showTab("feed")} style={[styles.compact, { borderColor: colors.line }]}>
                <Text style={{ color: colors.ink, fontWeight: "800" }}>
                  {t("homeFeed")} {formatTimer(breastElapsedMs(breast, now))}
                </Text>
              </Pressable>
            ) : null}
            {tab !== "sleep" && openSleep ? (
              <Pressable accessibilityRole="button" onPress={() => showTab("sleep")} style={[styles.compact, { borderColor: colors.line }]}>
                <Text style={{ color: colors.ink, fontWeight: "800" }}>
                  {t("homeSleep")} {formatTimer(Math.max(0, now - Date.parse(openSleep.startedAt)))}
                </Text>
              </Pressable>
            ) : null}
            {activity.length === 0 ? <Muted>{tab === "sleep" ? t("sleepEmpty") : tab === "change" ? t("changeEmpty") : t("noFeedsYet")}</Muted> : null}
            </View>
          }
          ListFooterComponent={
            <View style={styles.stack}>
          <ShowMore
            label={t("showMore")}
            onPress={() => router.push(tab === "feed" ? "/feed/pick" : tab === "change" ? "/diaper/pick" : "/sleep/pick")}
          />
          <Card>
            <WeekChart
              kind={tab}
              locale={app.locale}
              babyId={baby.id}
              birthDate={baby.birthDate}
              refreshKey={stamp}
              now={now}
            />
          </Card>

          <Card>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate("/growth")}
              style={styles.weightTap}
            >
              <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 16 }}>
                {baby.name.trim() ? t("namedWeight", { name: baby.name.trim() }) : t("babyWeightLabel")}
              </Text>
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
                  height={180}
                  compact
                  weightUnit={app.weightUnit}
                  babyName={baby.name}
                  currentLabel={false}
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

          <Disclaimer text={t("disclaimerFull")} />
            </View>
          }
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
        />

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
              <Text style={{ color: colors.link, fontWeight: "800" }}>{t("undo")}</Text>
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
              <Text style={{ color: colors.link, fontWeight: "800" }}>{t("edit")}</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </Screen>
  );
}

function ChoiceButton({
  label,
  background,
  color,
  onPress,
  borderColor,
}: {
  label: string;
  background: string;
  color: string;
  onPress: () => void;
  borderColor?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={[styles.choice, { backgroundColor: background, borderWidth: borderColor ? 2 : 0, borderColor: borderColor ?? "transparent" }]}
    >
      <Text style={{ color, fontWeight: "800", fontSize: 16 }} numberOfLines={1}>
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
      <Text style={{ color: colors.link, fontWeight: "800", fontSize: 16 }}>{label}</Text>
    </Pressable>
  );
}

function activityKey(item: ActivityItem): string {
  return item.kind === "feed" ? item.feed.id : item.kind === "diaper" ? item.diaper.id : item.sleep.id;
}

function signedWeight(deltaG: number, unit: WeightUnit): string {
  const sign = deltaG > 0 ? "+" : deltaG < 0 ? "−" : "";
  return `${sign}${formatWeight(Math.abs(deltaG), unit)}`;
}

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
  timer: { fontSize: 32, lineHeight: 38, fontWeight: "800", fontVariant: ["tabular-nums"], textAlign: "center" },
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
  content: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 8 },
  stack: { gap: 14 },
  tabs: { flexDirection: "row", gap: 8, borderBottomWidth: 2 },
  tab: {
    flex: 1,
    minHeight: 84,
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 10,
  },
  tileLabel: { fontSize: 16, fontWeight: "800", textAlign: "center" },
  start: { minHeight: 56, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  timerBox: { borderRadius: 16, borderWidth: 2, padding: 12, gap: 10, alignItems: "center" },
  timerTap: { alignSelf: "stretch", alignItems: "center" },
  mlRow: { alignSelf: "stretch", flexDirection: "row", gap: 8, alignItems: "center" },
  mlInput: { flex: 1, minHeight: 48, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, fontSize: 18, fontWeight: "800", fontFamily: "PlusJakartaSans_700Bold", textAlign: "center" },
  compact: { minHeight: 40, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
  startText: { fontSize: 20, fontWeight: "800" },
  choices: { flexDirection: "row", gap: 8 },
  choice: { flex: 1, minHeight: 56, borderRadius: 12, alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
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
  addWeight: { minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center", marginTop: 4 },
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
