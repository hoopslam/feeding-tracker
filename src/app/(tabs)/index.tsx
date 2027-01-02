import { useRouter } from "expo-router";
import { useCallback, useMemo, useState, type ReactElement } from "react";
import { FlatList, RefreshControl, StyleSheet, View } from "react-native";

import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { suggestedNextSide } from "@/domain/feeds";
import { runningSession, type ActivityLog } from "@/domain/session";
import { tummyDays } from "@/domain/stats";
import { buildTimeline, sinceLast, type ActivityItem } from "@/domain/timeline";
import type { Locale, Translate } from "@/i18n";
import { formatAge, formatSpan } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT, type EntryTab } from "@/state/settings";
import { syncNow } from "@/sync/engine";
import { DayHeader } from "@/ui/DayHeader";
import { Dock } from "@/ui/Dock";
import { HomeHeader } from "@/ui/HomeHeader";
import { PILL_SPACE, Screen } from "@/ui/layout";
import { StillSleeping } from "@/ui/StillSleeping";
import { Muted, Text } from "@/ui/text";
import { TimelineRow } from "@/ui/TimelineRow";
import { space, useColors } from "@/ui/theme";
import { useHomeTab } from "@/ui/useHomeTab";
import { useMinute } from "@/ui/useNow";

/** Rows added each time the end of the list is reached. */
const PAGE_SIZE = 30;

const SINCE = { feed: "sinceLastFeed", diaper: "sinceLastChange", sleep: "awakeFor", tummy: "sinceLastTummy" } as const;

function describeSince(item: ActivityItem, now: number, locale: Locale, t: Translate): string | null {
  const since = sinceLast(item, now);
  if (!since) return null;
  return since.stale ? t("notLately") : t(SINCE[item.kind], { gap: formatSpan(since.ms, locale) });
}

/** What the top of a list says in large type, and under it. Tummy time adds up over a day, so its total leads. */
function summarize(newest: ActivityItem | undefined, log: ActivityLog, now: number, locale: Locale, t: Translate) {
  const since = newest ? describeSince(newest, now, locale, t) : null;
  if (newest?.kind !== "tummy") return { lead: since, detail: null };
  const day = tummyDays(log.tummies, now).get(todayDateKey(new Date(now)));
  if (!day || day.ms < 30_000) return { lead: since, detail: null };
  const last = sinceLast(newest, now);
  return {
    lead: t("tummyToday", { time: formatSpan(day.ms, locale) }),
    detail: [
      day.times === 1 ? t("tummyOnce") : t("tummyTimes", { count: day.times }),
      last ? t("lastTummy", { gap: formatSpan(last.ms, locale) }) : null,
    ]
      .filter(Boolean)
      .join(", "),
  };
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
function EntryList({ tab, header }: { tab: EntryTab; header?: ReactElement }) {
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
  const { lead, detail } = summarize(rows[0]?.item, log, now, locale, t);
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
      renderItem={({ item }) => <TimelineRow row={item} today={today} onOpen={open} />}
      onEndReached={() => {
        if (limit < rows.length) setLimit(limit + PAGE_SIZE);
      }}
      onEndReachedThreshold={0.4}
      ListHeaderComponent={
        <>
          {header}
          <DayHeader day={today} today={today} kind={tab} />
          {lead ? (
            <View style={styles.summary}>
              <Text variant="title" numberOfLines={1} adjustsFontSizeToFit>
                {lead}
              </Text>
              {detail ? <Muted>{detail}</Muted> : null}
            </View>
          ) : null}
        </>
      }
      ListEmptyComponent={<Muted style={styles.empty}>{t("homeEmpty")}</Muted>}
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
  summary: { marginTop: space.xs, marginBottom: space.s },
  empty: { paddingVertical: space.l },
  footer: { paddingTop: space.l },
});
