import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { isoToLocalParts } from "@/domain/dates";
import type { DraftError } from "@/domain/entryDraft";
import { isSessionPaused, looksForgotten, sessionElapsedMs, sessionStart, type Session } from "@/domain/session";
import type { Feed, Sleep } from "@/domain/types";
import { formatClock, formatTimer } from "@/i18n/format";
import { useActions } from "@/state/actions";
import { useSettings, useT } from "@/state/settings";
import { Button, IconButton, Problem } from "@/ui/controls";
import { StopIcon } from "@/ui/icons";
import { SessionGlyph } from "@/ui/SessionGlyph";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, type, useColors } from "@/ui/theme";
import { useBottleAmount } from "@/ui/useBottleAmount";
import { useMinute, useNow } from "@/ui/useNow";
import { WhenField, type When } from "@/ui/WhenField";

/** The running session, with everything that can be done to it. Home and the timer screen share it. */
export function NowCard({ session, opensTimer = false }: { session: Session; opensTimer?: boolean }) {
  const colors = useColors();
  const bottle = session.kind === "feed" && session.row.kind === "bottle";
  return (
    <View
      style={[
        styles.card,
        { backgroundColor: colors.surface, borderColor: session.kind === "sleep" ? colors.sleep : colors.feed },
      ]}
    >
      <Elapsed session={session} opensTimer={opensTimer} />
      {bottle ? <BottleControls key={session.row.id} session={session} feed={session.row} /> : null}
      {session.kind === "feed" && !bottle ? <BreastControls session={session} feed={session.row} /> : null}
      {session.kind === "sleep" ? <SleepControls session={session} sleep={session.row} /> : null}
    </View>
  );
}

function Elapsed({ session, opensTimer }: { session: Session; opensTimer: boolean }) {
  const { locale } = useSettings();
  const router = useRouter();
  const t = useT();
  const now = useNow();
  const start = sessionStart(session);
  const paused = isSessionPaused(session);
  const name = t(paused ? "paused" : session.kind === "sleep" ? "sleepingNow" : "feedingNow");
  const elapsed = formatTimer(sessionElapsedMs(session, now));
  const since = t("startedAt", { time: formatClock(session.row.startedAt, locale) });
  return (
    <Pressable
      accessibilityRole={opensTimer ? "button" : undefined}
      accessibilityLabel={`${name}, ${t(start)}, ${elapsed}, ${since}`}
      accessibilityHint={opensTimer ? t("opensTimer") : undefined}
      disabled={!opensTimer}
      onPress={() => router.push("/timer")}
    >
      <View style={styles.head}>
        <SessionGlyph start={start} size={36} />
        <Text variant="heading" style={styles.fill} numberOfLines={1}>
          {session.kind === "sleep" ? name : `${name} · ${t(start)}`}
        </Text>
        <Text variant="small" tone="textMuted">
          {since}
        </Text>
      </View>
      <Text variant="display" tabular numberOfLines={1} adjustsFontSizeToFit>
        {elapsed}
      </Text>
    </Pressable>
  );
}

function StopButton({ session, bottleMl, onPress }: { session: Session; bottleMl?: number; onPress?: () => void }) {
  const actions = useActions();
  const t = useT();
  return (
    <View style={styles.fill}>
      <Button
        kind={session.kind === "sleep" ? "sleep" : "feed"}
        label={t("stop")}
        icon={(color) => <StopIcon color={color} />}
        onPress={() => {
          onPress?.();
          void actions.stop(session, bottleMl);
        }}
      />
    </View>
  );
}

function SleepControls({ session, sleep }: { session: Session; sleep: Sleep }) {
  const t = useT();
  const forgotten = looksForgotten(session, useMinute());
  return (
    <View style={styles.actions}>
      {forgotten ? (
        <>
          <Text variant="heading">{t("stillSleeping")}</Text>
          <WakeTime sleep={sleep} />
        </>
      ) : null}
      <View style={styles.row}>
        <StopButton session={session} />
      </View>
    </View>
  );
}

/** Ends a forgotten sleep when it really ended, instead of now. */
function WakeTime({ sleep }: { sleep: Sleep }) {
  const actions = useActions();
  const t = useT();
  const [woke, setWoke] = useState<When | null>(null);
  const [error, setError] = useState<DraftError | null>(null);
  if (!woke) {
    return <Button label={t("setWakeTime")} onPress={() => setWoke(isoToLocalParts(new Date().toISOString()))} />;
  }
  return (
    <>
      <WhenField label={t("woke")} value={woke} onChange={setWoke} />
      <Problem text={error ? t(error) : null} />
      <Button label={t("save")} onPress={() => void actions.setWakeTime(sleep, woke).then(setError)} />
    </>
  );
}

function BreastControls({ session, feed }: { session: Session; feed: Feed }) {
  const actions = useActions();
  const t = useT();
  const paused = isSessionPaused(session);
  return (
    <View style={styles.actions}>
      <View style={styles.row}>
        <View style={styles.fill}>
          <Button label={t("switchSide")} onPress={() => void actions.switchSide()} />
        </View>
        <View style={styles.fill}>
          <Button label={t(paused ? "resume" : "pause")} onPress={() => void actions.togglePause(feed)} />
        </View>
      </View>
      <View style={styles.row}>
        <StopButton session={session} />
      </View>
    </View>
  );
}

function BottleControls({ session, feed }: { session: Session; feed: Feed }) {
  const colors = useColors();
  const t = useT();
  const bottle = useBottleAmount(feed);
  return (
    <View style={styles.actions}>
      <View style={styles.row}>
        <IconButton bordered label={t("less10")} onPress={() => bottle.step(-1)}>
          <Text variant="heading">−</Text>
        </IconButton>
        <View style={styles.amount}>
          <TextInput
            accessibilityLabel={t("bottleAmount")}
            value={bottle.text}
            onChangeText={bottle.change}
            keyboardType="number-pad"
            maxLength={3}
            selectTextOnFocus
            style={[styles.amountInput, { color: colors.text, borderColor: colors.outline }]}
          />
          <Text variant="strong" tone="textMuted">
            ml
          </Text>
        </View>
        <IconButton bordered label={t("more10")} onPress={() => bottle.step(1)}>
          <Text variant="heading">+</Text>
        </IconButton>
      </View>
      <Problem text={bottle.amount == null ? t("invalidMl") : bottle.failed ? t("saveFailed") : null} />
      <View style={styles.row}>
        <StopButton session={session} bottleMl={bottle.amount ?? undefined} onPress={bottle.settle} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 2, borderRadius: radius.card, padding: space.l, gap: space.m },
  head: { flexDirection: "row", alignItems: "center", gap: space.s },
  fill: { flex: 1 },
  actions: { gap: space.s },
  row: { flexDirection: "row", alignItems: "center", gap: space.s },
  amount: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.s },
  amountInput: {
    ...type.title,
    lineHeight: undefined,
    fontVariant: ["tabular-nums"],
    minWidth: 84,
    minHeight: TOUCH,
    borderBottomWidth: 2,
    textAlign: "center",
    paddingVertical: 0,
  },
});
