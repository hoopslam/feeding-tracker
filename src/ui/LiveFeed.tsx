import { useRouter } from "expo-router";
import { useRef } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso } from "@/domain/dates";
import {
  breastElapsedMs,
  endingSide,
  isPaused,
  pauseFeed,
  resumeFeed,
  setOpenSegmentStart,
  sideTotalsMs,
  startBreastFeed,
  stopFeed,
} from "@/domain/feeds";
import type { Feed } from "@/domain/types";
import { formatMinutes, formatTimer } from "@/i18n/format";
import { translate, type Locale } from "@/i18n";
import { useColors } from "@/ui/theme";
import { TimeField } from "@/ui/timePicker";
import { BigButton, Card, Disclaimer, Muted } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

export function LiveFeed({
  feed,
  locale,
  onSave,
  onStarted,
}: {
  feed: Feed;
  locale: Locale;
  onSave: (feed: Feed) => Promise<void>;
  /** Called with the new side's feed after Switch side saves both records. */
  onStarted?: (feed: Feed) => void;
}) {
  const colors = useColors();
  const router = useRouter();
  const now = useNow(true);
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const paused = isPaused(feed);
  const side = endingSide(feed);
  const totals = sideTotalsMs(feed, now);
  const open = feed.segments.find((segment) => segment.endedAt == null);
  const switching = useRef(false);
  const nowIso = () => new Date().toISOString();

  const save = async (next: Feed) => {
    await onSave(next);
    if (next.endedAt) router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
      <Text style={[styles.kicker, { color: colors.muted }]}>{paused ? t("paused") : t("inProgress")}</Text>
      <Text style={[styles.timer, { color: colors.ink }]}>{formatTimer(breastElapsedMs(feed, now))}</Text>
      <Text style={[styles.side, { color: side === "right" ? colors.change : colors.feed }]}>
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
            background={colors.feed}
            color={colors.onAccent}
            onPress={() => void save(resumeFeed(feed, side ?? "left", nowIso()))}
          />
        ) : (
          <>
            <BigButton
              label={t("switchSide")}
              background={side === "left" ? colors.change : colors.feed}
              color={colors.onAccent}
              onPress={() => {
                if (switching.current || side == null) return;
                switching.current = true;
                const at = nowIso();
                if (Date.parse(at) < Date.parse(feed.startedAt)) return;
                const next = startBreastFeed({
                  id: createId(),
                  householdId: feed.householdId,
                  babyId: feed.babyId,
                  side: side === "left" ? "right" : "left",
                  nowIso: at,
                });
                void onSave(stopFeed(feed, at))
                  .then(() => onSave(next))
                  .then(() => onStarted?.(next))
                  .finally(() => {
                    switching.current = false;
                  });
              }}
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
          background={colors.primary}
          color={colors.onAccent}
          onPress={() => void save(stopFeed(feed, nowIso()))}
        />
      </View>
      {open ? (
        <View style={styles.nudge}>
          <TimeField
            label={t("when")}
            locale={locale}
            value={isoToLocalParts(open.startedAt).time}
            onChange={(hhmm) => {
              const parts = isoToLocalParts(open.startedAt);
              let nextIso: string;
              try {
                nextIso = localDateTimeToIso(parts.date, hhmm);
              } catch {
                return;
              }
              const nowIso = new Date().toISOString();
              const next = setOpenSegmentStart(feed, nextIso, nowIso);
              const nextOpen = next.segments.find((segment) => segment.endedAt == null);
              if (nextOpen && nextOpen.startedAt !== open.startedAt) void save(next);
            }}
          />
          <Muted>{t("adjustHint")}</Muted>
        </View>
      ) : null}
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
});
