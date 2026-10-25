import { useRouter } from "expo-router";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import {
  breastElapsedMs,
  endingSide,
  isPaused,
  nudgeOpenSegment,
  pauseFeed,
  resumeFeed,
  sideTotalsMs,
  stopFeed,
  switchSide,
} from "@/domain/feeds";
import type { Feed, Side } from "@/domain/types";
import { formatMinutes, formatTimer } from "@/i18n/format";
import { translate, type Locale } from "@/i18n";
import { useColors } from "@/ui/theme";
import { BigButton, Card, Disclaimer, Muted } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

export function LiveFeed({
  feed,
  locale,
  onSave,
}: {
  feed: Feed;
  locale: Locale;
  onSave: (feed: Feed) => Promise<void>;
}) {
  const colors = useColors();
  const router = useRouter();
  const now = useNow(true);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const paused = isPaused(feed);
  const side = endingSide(feed);
  const totals = sideTotalsMs(feed, now);
  const nowIso = () => new Date().toISOString();

  const save = async (next: Feed) => {
    await onSave(next);
    if (next.endedAt) router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
      <Text style={[styles.kicker, { color: colors.muted }]}>{paused ? t("paused") : t("inProgress")}</Text>
      <Text style={[styles.timer, { color: colors.ink }]}>{formatTimer(breastElapsedMs(feed, now))}</Text>
      <Text style={[styles.side, { color: side === "right" ? colors.right : colors.left }]}>
        {side === "right" ? t("right") : t("left")}
      </Text>
      <Card>
        <Muted>{t("perSide")}</Muted>
        <Text style={[styles.body, { color: colors.ink }]}>
          {t("left")} {formatMinutes(totals.left / 60_000, locale)} · {t("right")}{" "}
          {formatMinutes(totals.right / 60_000, locale)}
        </Text>
      </Card>
      <View style={styles.actions}>
        {paused ? (
          <BigButton
            label={t("resume")}
            background={colors.accent}
            color={colors.onAccent}
            onPress={() => void save(resumeFeed(feed, side ?? "left", nowIso()))}
          />
        ) : (
          <>
            <BigButton
              label={t("switchSide")}
              background={side === "left" ? colors.right : colors.left}
              color={colors.onAccent}
              onPress={() => void save(switchSide(feed, nowIso()))}
            />
            <BigButton
              label={t("pause")}
              background={colors.card}
              color={colors.ink}
              onPress={() => void save(pauseFeed(feed, nowIso()))}
            />
          </>
        )}
        <BigButton
          label={t("stopSave")}
          background={colors.ink}
          color={colors.bg}
          onPress={() => void save(stopFeed(feed, nowIso()))}
        />
      </View>
      {paused ? null : (
        <View style={styles.nudge}>
          <Muted>{t("adjustHint")}</Muted>
          <View style={styles.row}>
            <View style={styles.grow}>
              <BigButton
                label={t("adjustEarlier")}
                background={colors.card}
                color={colors.ink}
                onPress={() => void save(nudgeOpenSegment(feed, -1, nowIso()))}
              />
            </View>
            <View style={styles.grow}>
              <BigButton
                label={t("adjustLater")}
                background={colors.card}
                color={colors.ink}
                onPress={() => void save(nudgeOpenSegment(feed, 1, nowIso()))}
              />
            </View>
          </View>
        </View>
      )}
      <Disclaimer text={t("disclaimerShort")} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  kicker: { fontSize: 14, fontWeight: "700" },
  timer: { fontSize: 64, lineHeight: 72, fontWeight: "800", fontVariant: ["tabular-nums"] },
  side: { fontSize: 22, fontWeight: "800" },
  body: { fontSize: 18, fontWeight: "700" },
  actions: { gap: 10 },
  nudge: { gap: 8 },
  row: { flexDirection: "row", gap: 8 },
  grow: { flex: 1 },
});
