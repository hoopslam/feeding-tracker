import { useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { suggestedNextSide } from "@/domain/feeds";
import { recentlyEnded, runningSession, sessionStart } from "@/domain/session";
import { buildTimeline } from "@/domain/timeline";
import { formatAge } from "@/i18n/format";
import { useActions } from "@/state/actions";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { syncNow } from "@/sync/engine";
import { Button } from "@/ui/controls";
import { Dock } from "@/ui/Dock";
import { LastFacts } from "@/ui/LastFacts";
import { Screen, TabHeader } from "@/ui/layout";
import { NowCard } from "@/ui/NowCard";
import { SyncChip } from "@/ui/SyncChip";
import { Muted } from "@/ui/text";
import { TimelineRow } from "@/ui/TimelineRow";
import { ToastHost } from "@/ui/ToastHost";
import { space, useColors } from "@/ui/theme";
import { useMinute } from "@/ui/useNow";

/** Enough to see the last few hours. Logs has the rest. */
const RECENT_ROWS = 8;

export default function HomeScreen() {
  const log = useLog();
  const { locale, trackSleep } = useSettings();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const actions = useActions();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const [refreshing, setRefreshing] = useState(false);
  const running = runningSession(log);
  const recentEnd = running ? null : recentlyEnded(log, now);
  const ended = recentEnd?.kind === "sleep" && !trackSleep ? null : recentEnd;
  const runningId = running?.row.id;
  const recent = useMemo(() => {
    // The card above already shows what is running.
    const finished = (row: { id: string }) => row.id !== runningId;
    return buildTimeline({ ...log, feeds: log.feeds.filter(finished), sleeps: log.sleeps.filter(finished) }).slice(0, RECENT_ROWS);
  }, [log, runningId]);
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
      <Dock running={running} nextSide={suggestedNextSide(log.feeds)} />
      <LastFacts log={log} running={running} />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.content}
        data={recent}
        keyExtractor={(row) => row.id}
        renderItem={({ item }) => <TimelineRow row={item} today={today} onOpen={open} />}
        ListHeaderComponent={
          <View style={styles.status}>
            {running ? <NowCard session={running} opensTimer /> : null}
            {ended ? (
              <Button
                label={t("continueWhat", { what: t(sessionStart(ended)) })}
                onPress={() => void actions.continueSession(ended)}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={<Muted style={styles.empty}>{t("homeEmpty")}</Muted>}
        ListFooterComponent={
          <View style={styles.footer}>
            {recent.length > 0 ? <Button label={t("allLogs")} onPress={() => router.navigate("/history")} /> : null}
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
      <ToastHost />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingBottom: space.l },
  status: { gap: space.l, paddingTop: space.s },
  empty: { paddingVertical: space.xl },
  footer: { gap: space.l, paddingTop: space.l },
});
