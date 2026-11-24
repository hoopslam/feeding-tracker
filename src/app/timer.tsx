import { useEffect, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso } from "@/domain/dates";
import { endingSide, latestBottleDefaults, openBottle, startBreastFeed, stopFeed, activeFeed } from "@/domain/feeds";
import { activeSleep } from "@/domain/sleep";
import { translate } from "@/i18n";
import { formatTimer } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { useColors } from "@/ui/theme";
import { useNow } from "@/ui/useNow";
import { BigButton, NavBar, Screen, Text, TextField } from "@/ui/ui";

export default function TimerScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const breast = activeFeed(app.feeds);
  const bottle = openBottle(app.feeds);
  const sleep = activeSleep(app.sleeps);
  const feed = breast ?? bottle;
  const now = useNow(Boolean(feed || sleep));
  const startedAt = feed?.startedAt ?? sleep?.startedAt;
  const parts = startedAt ? isoToLocalParts(startedAt) : null;
  const [ml, setMl] = useState(bottle?.bottleMl ? String(bottle.bottleMl) : "");

  useEffect(() => {
    if (!feed && !sleep) router.back();
  }, [feed, sleep, router]);

  useEffect(() => {
    if (!bottle) return;
    const amount = Math.round(Number(ml));
    if (!Number.isFinite(amount) || amount < 1 || amount > 500 || amount === bottle.bottleMl) return;
    const handle = setTimeout(() => {
      void app.persistFeed({ ...bottle, bottleMl: amount, updatedAt: new Date().toISOString() });
    }, 400);
    return () => clearTimeout(handle);
  }, [ml, bottle, app]);

  if (!feed && !sleep) return null;
  const elapsed = formatTimer(Math.max(0, now - Date.parse(startedAt ?? "")));
  const accent = sleep && !feed ? colors.sleep : colors.feed;

  const changeStart = async (date: string, time: string) => {
    let at: string;
    try {
      at = localDateTimeToIso(date, time);
    } catch {
      return;
    }
    if (Date.parse(at) > Date.now()) return;
    const updatedAt = new Date().toISOString();
    if (feed) await app.persistFeed({ ...feed, startedAt: at, updatedAt });
    else if (sleep) await app.persistSleep({ ...sleep, startedAt: at, updatedAt });
  };

  const stop = async () => {
    const nowIso = new Date().toISOString();
    if (feed?.kind === "breast") await app.persistFeed(stopFeed(feed, nowIso));
    else if (feed) {
      const amount = Math.round(Number(ml));
      await app.persistFeed({
        ...feed,
        endedAt: nowIso,
        bottleMl: amount >= 1 && amount <= 500 ? amount : feed.bottleMl ?? latestBottleDefaults(app.feeds).ml,
        bottleContents: feed.bottleContents ?? "formula",
        updatedAt: nowIso,
      });
    } else if (sleep) {
      await app.persistSleep({ ...sleep, endedAt: nowIso, updatedAt: nowIso });
    }
    router.back();
  };

  const switchSide = async () => {
    if (!breast) return;
    const side = endingSide(breast);
    if (!side) return;
    const nowIso = new Date().toISOString();
    const next = startBreastFeed({
      id: createId(),
      householdId: app.householdId,
      babyId: breast.babyId,
      side: side === "left" ? "right" : "left",
      nowIso,
    });
    await app.persistBatch([
      { kind: "feed", row: stopFeed(breast, nowIso) },
      { kind: "feed", row: next },
    ]);
  };

  return (
    <Screen>
      <NavBar title={feed ? t("homeFeed") : t("homeSleep")} backLabel={t("back")} onBack={() => router.back()} />
      <View style={styles.body}>
        <Text style={[styles.elapsed, { color: colors.ink }]}>{elapsed}</Text>
        {parts ? (
          <>
            <DateField
              label={t("bottleStart")}
              value={parts.date}
              onChange={(date) => void changeStart(date, parts.time)}
              locale={app.locale}
              previousLabel={t("dayBefore")}
              nextLabel={t("dayAfter")}
            />
            <TimeField
              label={t("bottleStart")}
              showLabel={false}
              value={parts.time}
              onChange={(time) => void changeStart(parts.date, time)}
              locale={app.locale}
            />
          </>
        ) : null}
        {breast ? (
          <Pressable accessibilityRole="button" onPress={() => void switchSide()} style={[styles.switch, { backgroundColor: colors.feed }]}>
            <Text style={{ color: colors.onAccent, fontWeight: "800" }}>
              {t("switchSide")} · {endingSide(breast) === "right" ? t("right") : t("left")}
            </Text>
          </Pressable>
        ) : null}
        {bottle ? (
          <TextField label={t("bottleAmount")} value={ml} onChangeText={setMl} keyboard="number-pad" />
        ) : null}
        <BigButton label={t("homeStop")} background={accent} color={colors.onAccent} onPress={() => void stop()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { flex: 1, padding: 20, gap: 12, justifyContent: "center" },
  elapsed: { fontSize: 56, lineHeight: 64, fontWeight: "800", textAlign: "center" },
  switch: { minHeight: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
