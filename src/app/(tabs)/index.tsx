import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { suggestedNextSide } from "@/domain/feeds";
import { runningSession } from "@/domain/session";
import { buildTimeline, sinceLast, type ActivityItem } from "@/domain/timeline";
import type { Locale, Translate } from "@/i18n";
import { formatAge, formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT, type HomeTab } from "@/state/settings";
import { syncNow } from "@/sync/engine";
import { Button } from "@/ui/controls";
import { Dock } from "@/ui/Dock";
import { LogsIcon } from "@/ui/icons";
import { Screen, TabHeader } from "@/ui/layout";
import { StillSleeping } from "@/ui/StillSleeping";
import { SyncChip } from "@/ui/SyncChip";
import { Muted } from "@/ui/text";
import { TimelineRow } from "@/ui/TimelineRow";
import { space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

/** Enough to see the last few hours. Logs has the rest. */
const RECENT_ROWS = 8;

const TABS: readonly HomeTab[] = ["feed", "change", "sleep"];

const SINCE = { feed: "sinceLastFeed", diaper: "sinceLastChange", sleep: "awakeFor" } as const;

function describeSince(item: ActivityItem, now: number, locale: Locale, t: Translate): string | null {
  const since = sinceLast(item, now);
  if (!since) return null;
  return since.stale ? t("notLately") : t(SINCE[item.kind], { gap: formatSpan(since.ms, locale) });
}

export default function HomeScreen() {
  const log = useLog();
  const { locale, trackSleep, homeTab, setHomeTab } = useSettings();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const [refreshing, setRefreshing] = useState(false);
  const running = runningSession(log);
  // A partner's phone can start a sleep that this one does not track. It still needs its Stop.
  const showSleep = trackSleep || running?.kind === "sleep";
  const tab = homeTab === "sleep" && !showSleep ? "feed" : homeTab;
  const recent = useMemo(
    () => buildTimeline(log, tab === "change" ? "diaper" : tab).slice(0, RECENT_ROWS),
    [log, tab],
  );
  const open = useCallback((path: string) => router.push(path), [router]);

  if (!log.baby) return null;

  const refresh = async () => {
    setRefreshing(true);
    // A failure shows in the sync chip.
    await syncNow().catch(() => undefined);
    setRefreshing(false);
  };

  return (
    <Screen inTabs>
      <TabHeader
        title={log.baby.name}
        detail={formatAge(Math.max(0, calendarDaysBetween(log.baby.birthDate, today)), locale)}
        trailing={<SyncChip />}
      />
      <Dock
        tabs={TABS.filter((kind) => kind !== "sleep" || showSleep)}
        tab={tab}
        onTab={setHomeTab}
        running={running}
        nextSide={suggestedNextSide(log.feeds)}
      />
      <FlatList
        key={tab}
        style={styles.list}
        contentContainerStyle={styles.content}
        data={recent}
        keyExtractor={(row) => row.id}
        renderItem={({ item, index }) => (
          <TimelineRow
            row={item}
            today={today}
            since={index === 0 ? describeSince(item.item, now, locale, t) : null}
            onOpen={open}
          />
        )}
        ListHeaderComponent={
          running ? (
            <View style={styles.status}>
              <StillSleeping key={running.row.id} session={running} />
            </View>
          ) : undefined
        }
        ListEmptyComponent={<Muted style={styles.empty}>{t("homeEmpty")}</Muted>}
        ListFooterComponent={
          <View style={styles.footer}>
            {recent.length > 0 ? (
              <View style={styles.more}>
                <Button
                  small
                  label={t("allLogs")}
                  icon={(color) => <LogsIcon color={color} size={18} />}
                  onPress={() => router.navigate("/history")}
                />
              </View>
            ) : null}
            <Muted>{t("disclaimer")}</Muted>
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            tintColor={colors.feed}
            colors={[colors.feed]}
            progressBackgroundColor={colors.surface}
            onRefresh={() => void refresh()}
          />
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingBottom: space.l },
  status: { paddingTop: space.s },
  empty: { paddingVertical: space.xl },
  more: { alignSelf: "center" },
  footer: { gap: space.l, paddingTop: space.l },
});
