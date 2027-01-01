import { useRouter } from "expo-router";
import { useCallback, useMemo, useState, type ReactElement } from "react";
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
import { Dock } from "@/ui/Dock";
import { HomeHeader } from "@/ui/HomeHeader";
import { PILL_SPACE, Screen } from "@/ui/layout";
import { StillSleeping } from "@/ui/StillSleeping";
import { Muted } from "@/ui/text";
import { TimelineRow } from "@/ui/TimelineRow";
import { space, useColors } from "@/ui/theme";
import { useHomeTab } from "@/ui/useHomeTab";
import { useMinute } from "@/ui/useNow";

/** Rows added each time the end of the list is reached. */
const PAGE_SIZE = 30;

const SINCE = { feed: "sinceLastFeed", diaper: "sinceLastChange", sleep: "awakeFor" } as const;

function describeSince(item: ActivityItem, now: number, locale: Locale, t: Translate): string | null {
  const since = sinceLast(item, now);
  if (!since) return null;
  return since.stale ? t("notLately") : t(SINCE[item.kind], { gap: formatSpan(since.ms, locale) });
}

export default function HomeScreen() {
  const log = useLog();
  const { locale, setHomeTab } = useSettings();
  const today = todayDateKey(new Date(useMinute()));
  const running = runningSession(log);
  const { tabs, tab } = useHomeTab(running);

  if (!log.baby) return null;

  return (
    <Screen inTabs>
      <HomeHeader
        name={log.baby.name}
        age={formatAge(Math.max(0, calendarDaysBetween(log.baby.birthDate, today)), locale)}
        running={running}
      />
      <Dock tabs={tabs} tab={tab} onTab={setHomeTab} running={running} nextSide={suggestedNextSide(log.feeds)} />
      <EntryList
        key={tab}
        tab={tab}
        header={
          running ? (
            <View style={styles.status}>
              <StillSleeping key={running.row.id} session={running} />
            </View>
          ) : undefined
        }
      />
    </Screen>
  );
}

/** Every entry of the open tab, a page at a time. Give it the tab as its key, so each starts at the top. */
function EntryList({ tab, header }: { tab: HomeTab; header?: ReactElement }) {
  const log = useLog();
  const { locale } = useSettings();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [refreshing, setRefreshing] = useState(false);
  const rows = useMemo(() => buildTimeline(log, tab === "change" ? "diaper" : tab), [log, tab]);
  const open = useCallback((path: string) => router.push(path), [router]);

  const refresh = async () => {
    setRefreshing(true);
    // A failure shows in the sync chip.
    await syncNow().catch(() => undefined);
    setRefreshing(false);
  };

  return (
    <FlatList
      testID="entries"
      style={styles.list}
      contentContainerStyle={styles.content}
      data={rows.slice(0, limit)}
      keyExtractor={(row) => row.id}
      renderItem={({ item, index }) => (
        <TimelineRow
          row={item}
          today={today}
          since={index === 0 && tab !== "all" ? describeSince(item.item, now, locale, t) : null}
          onOpen={open}
        />
      )}
      onEndReached={() => {
        if (limit < rows.length) setLimit(limit + PAGE_SIZE);
      }}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={header}
      ListEmptyComponent={<Muted style={styles.empty}>{t(tab === "all" ? "nothingYet" : "homeEmpty")}</Muted>}
      ListFooterComponent={<Muted style={styles.footer}>{t("disclaimer")}</Muted>}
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
  );
}

const styles = StyleSheet.create({
  list: { flex: 1 },
  content: { paddingHorizontal: space.xl, paddingBottom: PILL_SPACE },
  status: { paddingTop: space.s },
  empty: { paddingVertical: space.xl },
  footer: { paddingTop: space.l },
});
