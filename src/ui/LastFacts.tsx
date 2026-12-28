import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { isOverLimit } from "@/domain/limits";
import type { ActivityLog, Session } from "@/domain/session";
import { latestFacts, type ActivityItem } from "@/domain/timeline";
import { formatClock, formatSpan } from "@/i18n/format";
import { useSettings, useT } from "@/state/settings";
import { describeEntry, entryPath } from "@/ui/describe";
import { Text } from "@/ui/text";
import { space, TOUCH, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

const NOTHING = "—";

/**
 * How long it has been since each kind of entry, in columns under the dock's buttons. A column
 * never moves or disappears: it shows a dash without an entry, and says so while one is running.
 */
export function LastFacts({ log, running }: { log: ActivityLog; running: Session | null }) {
  const { locale, trackSleep } = useSettings();
  const t = useT();
  const now = useMinute();
  const { feed, diaper, sleep } = latestFacts(log);
  const since = (at: string) => now - Date.parse(at);
  const span = (at: string) => formatSpan(since(at), locale);

  const feedFact = (): Fact => {
    if (running?.kind === "feed") {
      const { row } = running;
      return {
        value: t("feedingNow"),
        detail: t("startedAt", { time: formatClock(row.startedAt, locale) }),
        item: { kind: "feed", at: row.startedAt, feed: row },
      };
    }
    if (!feed) return { value: NOTHING };
    const item = { kind: "feed", at: feed.startedAt, feed } as const;
    return {
      value: span(feed.startedAt),
      detail: `${describeEntry(item, locale, t)} · ${formatClock(feed.startedAt, locale)}`,
      item,
    };
  };

  const changeFact = (): Fact => {
    if (!diaper) return { value: NOTHING };
    const item = { kind: "diaper", at: diaper.at, diaper } as const;
    if (isOverLimit("changeGap", since(diaper.at))) return { value: NOTHING, detail: t("notLately"), item };
    return { value: span(diaper.at), item };
  };

  const awakeFact = (): Fact => {
    if (running?.kind === "sleep") {
      const { row } = running;
      return { value: t("asleep"), item: { kind: "sleep", at: row.startedAt, sleep: row } };
    }
    if (!sleep?.endedAt) return { value: NOTHING };
    const item = { kind: "sleep", at: sleep.startedAt, sleep } as const;
    if (isOverLimit("awake", since(sleep.endedAt))) return { value: NOTHING, detail: t("notLately"), item };
    return { value: span(sleep.endedAt), item };
  };

  return (
    <View style={styles.strip}>
      <Column label={t("sinceFeed")} color="feed" fact={feedFact()} wide />
      <Column label={t("change")} color="change" fact={changeFact()} />
      {trackSleep ? <Column label={t("awake")} color="sleep" fact={awakeFact()} /> : null}
    </View>
  );
}

/** `item` is the entry a tap opens. */
type Fact = { value: string; detail?: string; item?: ActivityItem };

function Column({
  label,
  color,
  fact,
  wide = false,
}: {
  label: string;
  color: "feed" | "change" | "sleep";
  fact: Fact;
  /** The feed column is as wide as the three feed buttons. */
  wide?: boolean;
}) {
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const { value, detail, item } = fact;
  return (
    <Pressable
      accessibilityRole={item ? "button" : undefined}
      accessibilityLabel={[`${label}: ${value}`, detail].filter(Boolean).join(". ")}
      accessibilityHint={item ? t("opensEntry") : undefined}
      disabled={!item}
      onPress={() => item && router.push(entryPath(item))}
      style={({ pressed }) => [
        styles.column,
        wide ? styles.wide : null,
        { borderLeftColor: colors[color], opacity: pressed ? 0.6 : 1 },
      ]}
    >
      <Text variant="label" tone="textMuted" numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.3} style={wide ? null : styles.small}>
        {label}
      </Text>
      {/* A narrow column puts hours over minutes when both do not fit on a line. */}
      <Text
        variant={wide ? "title" : "strong"}
        tabular
        numberOfLines={wide ? 1 : 2}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={1.3}
        style={wide ? null : styles.value}
      >
        {value}
      </Text>
      {detail ? (
        <Text variant="small" tone="textMuted" numberOfLines={wide ? 2 : 3} maxFontSizeMultiplier={1.3} style={wide ? null : styles.note}>
          {detail}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // The dock's margin and border, so each column starts under its button.
  strip: { flexDirection: "row", marginHorizontal: space.m + 1, paddingVertical: space.m },
  column: { flex: 1, minHeight: TOUCH, borderLeftWidth: 3, paddingLeft: 6 },
  wide: { flex: 3, paddingRight: space.s },
  value: { fontSize: 14, lineHeight: 19 },
  small: { fontSize: 12, lineHeight: 16 },
  note: { fontSize: 11, lineHeight: 14 },
});
