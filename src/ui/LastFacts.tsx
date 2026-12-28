import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import type { ActivityItem } from "@/domain/timeline";
import type { ActivityLog } from "@/domain/session";
import { latestFacts } from "@/domain/timeline";
import type { MessageKey } from "@/i18n";
import { formatClock, formatSpan } from "@/i18n/format";
import { useSettings, useT } from "@/state/settings";
import { describeEntry, entryPath } from "@/ui/describe";
import { Text } from "@/ui/text";
import { space, useColors, type Colors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

type Fact = { label: MessageKey; color: keyof Colors; at: string; item: ActivityItem };

/**
 * How long it has been since each kind of entry. The feed leads when nothing is running.
 * While something runs, its own fact is left out, since the card above already shows it.
 */
export function LastFacts({ log, running }: { log: ActivityLog; running: "feed" | "sleep" | null }) {
  const facts = lastFacts(log).filter((fact) => fact.item.kind !== running);
  const lead = running ? undefined : facts[0];
  const others = facts.filter((fact) => fact !== lead);
  if (facts.length === 0) return null;
  return (
    <View style={styles.block}>
      {lead ? <FactView fact={lead} lead /> : null}
      {others.length > 0 ? (
        <View style={styles.pair}>
          {others.map((fact) => (
            <FactView key={fact.label} fact={fact} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

function lastFacts(log: ActivityLog): Fact[] {
  const { feed, diaper, sleep } = latestFacts(log);
  const facts: Fact[] = [];
  if (feed) {
    facts.push({ label: "sinceFeed", color: "feed", at: feed.startedAt, item: { kind: "feed", at: feed.startedAt, feed } });
  }
  if (diaper) {
    facts.push({ label: "sinceChange", color: "change", at: diaper.at, item: { kind: "diaper", at: diaper.at, diaper } });
  }
  // Awake time is what matters about the last sleep, so it counts from when it ended.
  if (sleep?.endedAt) {
    facts.push({ label: "sinceSleep", color: "sleep", at: sleep.endedAt, item: { kind: "sleep", at: sleep.startedAt, sleep } });
  }
  return facts;
}

function FactView({ fact, lead = false }: { fact: Fact; lead?: boolean }) {
  const { locale } = useSettings();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const label = t(fact.label);
  const value = formatSpan(now - Date.parse(fact.at), locale);
  const detail = `${describeEntry(fact.item, locale, t)} · ${formatClock(fact.at, locale)}`;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}. ${detail}`}
      onPress={() => router.push(entryPath(fact.item))}
      style={[styles.fact, lead ? null : styles.half, { borderLeftColor: colors[fact.color] }]}
    >
      <Text variant="label" tone="textMuted">
        {label}
      </Text>
      <Text variant={lead ? "display" : "title"} tabular numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      <Text variant="small" tone="textMuted" numberOfLines={2}>
        {detail}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  block: { gap: space.xl },
  pair: { flexDirection: "row", gap: space.l },
  fact: { borderLeftWidth: 3, paddingLeft: space.m },
  half: { flex: 1 },
});
