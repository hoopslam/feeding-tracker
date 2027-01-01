import { useRouter } from "expo-router";
import type { ReactNode } from "react";
import { Pressable, StyleSheet, TextInput, View } from "react-native";

import { endingSide, isPaused, otherSide } from "@/domain/feeds";
import { isSessionPaused, sessionElapsedMs, sessionStart, type Session, type SessionStart } from "@/domain/session";
import type { DiaperKind, Feed, Side } from "@/domain/types";
import { formatTimer } from "@/i18n/format";
import { useActions } from "@/state/actions";
import { useT, type HomeTab } from "@/state/settings";
import { IconButton, Problem } from "@/ui/controls";
import { folderFill, folderMuted, FolderTabs } from "@/ui/FolderTabs";
import { ChangeKindIcon, MinusIcon, PauseIcon, PlayIcon, PlusIcon, StopIcon } from "@/ui/icons";
import { SessionGlyph } from "@/ui/SessionGlyph";
import { Text } from "@/ui/text";
import { radius, space, TOUCH, type, useColors } from "@/ui/theme";
import { useBottleAmount } from "@/ui/useBottleAmount";
import { useNow } from "@/ui/useNow";

const FEEDS: readonly SessionStart[] = ["left", "right", "bottle"];
const CHANGES: readonly DiaperKind[] = ["pee", "poop", "both"];
const GLYPH = 48;

/**
 * Home's folder: a tab for each kind, and under it the buttons that log that kind. While a feed
 * or sleep runs, its buttons turn into the timer. It is at the top, away from the tab bar, so
 * that neither is tapped by mistake.
 */
export function Dock({
  tabs,
  tab,
  onTab,
  running,
  nextSide,
}: {
  tabs: readonly HomeTab[];
  tab: HomeTab;
  onTab: (tab: HomeTab) => void;
  running: Session | null;
  nextSide: Side | null;
}) {
  const colors = useColors();
  return (
    <View style={styles.folder}>
      <FolderTabs tabs={tabs} tab={tab} onTab={onTab} running={running?.kind} />
      <View style={[styles.panel, { backgroundColor: folderFill(colors, tab) }]}>
        {running?.kind === tab ? (
          <TimerRow session={running} />
        ) : tab === "feed" ? (
          <FeedButtons nextSide={nextSide} />
        ) : tab === "change" ? (
          <ChangeButtons />
        ) : (
          <SleepButton />
        )}
      </View>
    </View>
  );
}

function FeedButtons({ nextSide }: { nextSide: Side | null }) {
  const actions = useActions();
  const t = useT();
  return FEEDS.map((start) => (
    <DockItem
      key={start}
      label={t(start)}
      suggested={start === nextSide}
      onPress={() => void actions.start(start)}
    >
      <SessionGlyph start={start} size={GLYPH} />
    </DockItem>
  ));
}

function ChangeButtons() {
  const colors = useColors();
  const actions = useActions();
  const t = useT();
  return CHANGES.map((kind) => (
    <DockItem key={kind} label={t(kind)} onPress={() => void actions.logChange(kind)}>
      <View style={[styles.circle, { backgroundColor: colors.change }]}>
        <ChangeKindIcon kind={kind} color={colors.onAccent} size={26} />
      </View>
    </DockItem>
  ));
}

function SleepButton() {
  const actions = useActions();
  const t = useT();
  return (
    <DockItem label={t("startSleep")} onPress={() => void actions.start("sleep")}>
      <SessionGlyph start="sleep" size={GLYPH} />
    </DockItem>
  );
}

/** What is running, in place of the buttons that started it. Tapping the time opens the entry. */
function TimerRow({ session }: { session: Session }) {
  if (session.kind === "feed" && session.row.kind === "bottle") {
    return <BottleTimer key={session.row.id} session={session} feed={session.row} />;
  }
  return (
    <>
      <Elapsed session={session} />
      {session.kind === "feed" ? <BreastControls feed={session.row} /> : null}
      <StopItem session={session} />
    </>
  );
}

function Elapsed({ session }: { session: Session }) {
  const router = useRouter();
  const t = useT();
  const now = useNow();
  const start = sessionStart(session);
  const elapsed = formatTimer(sessionElapsedMs(session, now));
  const name = isSessionPaused(session) ? `${t(start)} · ${t("paused")}` : t(start);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${name}, ${elapsed}`}
      accessibilityHint={t("opensEntry")}
      onPress={() => router.push(`/${session.kind}/${session.row.id}`)}
      style={({ pressed }) => [styles.timer, { opacity: pressed ? 0.6 : 1 }]}
    >
      <Text variant="title" tabular numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
        {elapsed}
      </Text>
      <Text variant="label" tone={folderMuted(session.kind)} numberOfLines={1} maxFontSizeMultiplier={1.3}>
        {name}
      </Text>
    </Pressable>
  );
}

function StopItem({ session, bottleMl, onPress }: { session: Session; bottleMl?: number; onPress?: () => void }) {
  const colors = useColors();
  const actions = useActions();
  const t = useT();
  return (
    <DockItem
      label={t("stop")}
      onPress={() => {
        onPress?.();
        void actions.stop(session, bottleMl);
      }}
    >
      <View style={[styles.circle, { backgroundColor: colors[session.kind] }]}>
        <StopIcon color={colors.onAccent} size={20} />
      </View>
    </DockItem>
  );
}

/** Pause, and the other side, which ends this one and starts its own record. */
function BreastControls({ feed }: { feed: Feed }) {
  const colors = useColors();
  const actions = useActions();
  const t = useT();
  const paused = isPaused(feed);
  const other = otherSide(endingSide(feed) ?? "left");
  const PauseOrPlay = paused ? PlayIcon : PauseIcon;
  return (
    <>
      <DockItem label={t(paused ? "resume" : "pause")} onPress={() => void actions.togglePause(feed)}>
        <View style={[styles.circle, { backgroundColor: colors.control }]}>
          <PauseOrPlay color={colors.text} size={22} />
        </View>
      </DockItem>
      <DockItem label={t(other)} onPress={() => void actions.start(other)}>
        <SessionGlyph start={other} size={GLYPH} />
      </DockItem>
    </>
  );
}

/** The amount can be stepped by ten, or tapped and typed, while the bottle runs. */
function BottleTimer({ session, feed }: { session: Session; feed: Feed }) {
  const colors = useColors();
  const t = useT();
  const bottle = useBottleAmount(feed);
  const wrong = bottle.amount == null;
  return (
    <View style={styles.bottle}>
      <View style={styles.row}>
        <Elapsed session={session} />
        <View style={styles.amount}>
          <View style={[styles.stepper, { backgroundColor: colors.control }]}>
            <IconButton label={t("less10")} onPress={() => bottle.step(-1)}>
              <MinusIcon color={colors.text} size={20} />
            </IconButton>
            <TextInput
              accessibilityLabel={t("bottleAmount")}
              value={bottle.text}
              onChangeText={bottle.change}
              keyboardType="number-pad"
              returnKeyType="done"
              maxLength={3}
              selectTextOnFocus
              maxFontSizeMultiplier={1.2}
              style={[styles.input, { color: wrong ? colors.danger : colors.text }]}
            />
            <IconButton label={t("more10")} onPress={() => bottle.step(1)}>
              <PlusIcon color={colors.text} size={20} />
            </IconButton>
          </View>
          <Text variant="label" maxFontSizeMultiplier={1.3}>
            ml
          </Text>
        </View>
        <StopItem session={session} bottleMl={bottle.amount ?? undefined} onPress={bottle.settle} />
      </View>
      {wrong || bottle.failed ? (
        <View style={styles.problem}>
          <Problem text={t(wrong ? "invalidMl" : "saveFailed")} />
        </View>
      ) : null}
    </View>
  );
}

function DockItem({
  label,
  suggested = false,
  onPress,
  children,
}: {
  label: string;
  /** Rings the side to use next. */
  suggested?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={suggested ? `${label}, ${t("next")}` : label}
      onPress={onPress}
      style={({ pressed }) => [styles.item, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={[styles.ring, { borderColor: suggested ? colors.feedText : "transparent" }]}>{children}</View>
      <Text variant="label" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  folder: { marginHorizontal: space.m, marginTop: space.xs },
  panel: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderBottomLeftRadius: radius.card,
    borderBottomRightRadius: radius.card,
    paddingTop: space.m,
    paddingBottom: space.m,
  },
  timer: { flex: 2, alignSelf: "stretch", justifyContent: "center", paddingLeft: space.l },
  bottle: { flex: 1, gap: space.s },
  row: { flexDirection: "row", alignItems: "flex-start" },
  problem: { paddingHorizontal: space.l },
  amount: { alignItems: "center", gap: space.xs },
  // As tall as a ringed circle, so the labels under both line up.
  stepper: { height: GLYPH, marginVertical: 5, flexDirection: "row", alignItems: "center", borderRadius: radius.round },
  input: { ...type.heading, lineHeight: undefined, fontVariant: ["tabular-nums"], width: 48, height: GLYPH, textAlign: "center", padding: 0 },
  item: { flex: 1, minHeight: TOUCH, alignItems: "center", gap: space.xs },
  ring: { borderWidth: 2, borderRadius: radius.round, padding: 3 },
  circle: { width: GLYPH, height: GLYPH, borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
});
