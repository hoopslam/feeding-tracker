import { useCallback, useEffect, useRef, useState } from "react";

import type { ActivityItem } from "@/data/repository";
import { getRepository } from "@/data/sqliteRepository";
import { localDayIsoRange } from "@/domain/dates";
import { PAGE_SIZE } from "@/domain/paging";
import type { Diaper, Feed, Sleep } from "@/domain/types";

export function dataStamp(rows: readonly { updatedAt: string }[]): string {
  let max = "";
  for (const row of rows) {
    if (row.updatedAt > max) max = row.updatedAt;
  }
  return `${rows.length}:${max}`;
}

export type { ActivityItem };

export function usePagedActivity(babyId: string, refreshKey: string) {
  return useOffsetPage<ActivityItem>(babyId, refreshKey, "activity");
}

const HOME_ACTIVITY_CAP = 5;

/** Five newest rows of one type. Home must not page further. */
export function useRecentActivity(babyId: string, kind: "feed" | "change" | "sleep", refreshKey: string) {
  const [rows, setRows] = useState<ActivityItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void getRepository().then(async (repository) => {
      if (!babyId) {
        if (!cancelled) setRows([]);
        return;
      }
      if (kind === "feed") {
        const page = await repository.listFeedsPage(babyId, HOME_ACTIVITY_CAP, 0);
        if (!cancelled) setRows(page.rows.slice(0, HOME_ACTIVITY_CAP).map((feed) => ({ kind: "feed", at: feed.startedAt, feed })));
      } else if (kind === "change") {
        const page = await repository.listDiapersPage(babyId, HOME_ACTIVITY_CAP, 0);
        if (!cancelled) setRows(page.rows.slice(0, HOME_ACTIVITY_CAP).map((diaper) => ({ kind: "diaper", at: diaper.at, diaper })));
      } else {
        const page = await repository.listSleepsPage(babyId, HOME_ACTIVITY_CAP, 0);
        if (!cancelled) setRows(page.rows.slice(0, HOME_ACTIVITY_CAP).map((sleep) => ({ kind: "sleep", at: sleep.startedAt, sleep })));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [babyId, kind, refreshKey]);

  return rows;
}

export function usePagedFeeds(babyId: string, refreshKey: string) {
  return useOffsetPage<Feed>(babyId, refreshKey, "feed");
}

export function usePagedDiapers(babyId: string, refreshKey: string) {
  return useOffsetPage<Diaper>(babyId, refreshKey, "diaper");
}

export function usePagedSleeps(babyId: string, refreshKey: string) {
  return useOffsetPage<Sleep>(babyId, refreshKey, "sleep");
}

function useOffsetPage<T>(babyId: string, refreshKey: string, which: "feed" | "diaper" | "activity" | "sleep") {
  const [rows, setRows] = useState<T[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const offset = useRef(0);
  const busy = useRef(false);
  const more = useRef(true);
  const generation = useRef(0);

  const loadMore = useCallback(() => {
    if (!babyId || busy.current || !more.current) return;
    busy.current = true;
    const start = offset.current;
    const token = generation.current;
    void getRepository()
      .then(async (repository) => {
        const page =
          which === "feed"
            ? await repository.listFeedsPage(babyId, PAGE_SIZE, start)
            : which === "diaper"
              ? await repository.listDiapersPage(babyId, PAGE_SIZE, start)
              : which === "sleep"
                ? await repository.listSleepsPage(babyId, PAGE_SIZE, start)
                : await repository.listActivityPage(babyId, PAGE_SIZE, start);
        return page as { rows: T[]; hasMore: boolean };
      })
      .then((page) => {
        if (token !== generation.current) return;
        offset.current = start + page.rows.length;
        more.current = page.hasMore;
        setHasMore(page.hasMore);
        setRows((prev) => (start === 0 ? (page.rows as T[]) : [...prev, ...(page.rows as T[])]));
      })
      .finally(() => {
        if (token === generation.current) busy.current = false;
      });
  }, [babyId, which]);

  useEffect(() => {
    generation.current += 1;
    offset.current = 0;
    more.current = true;
    busy.current = false;
    setRows([]);
    setHasMore(false);
    loadMore();
  }, [babyId, refreshKey, loadMore]);

  return { rows, hasMore, loadMore };
}

export function useTodayLog(babyId: string, today: string, refreshKey: string) {
  const [feeds, setFeeds] = useState<Feed[]>([]);
  const [counts, setCounts] = useState({ wet: 0, poop: 0 });

  useEffect(() => {
    let cancelled = false;
    const range = localDayIsoRange(today);
    void getRepository().then(async (repository) => {
      const [dayFeeds, dayCounts] = await Promise.all([
        repository.listFeedsStartedBetween(babyId, range.startIso, range.endIso),
        repository.countDiapersBetween(babyId, range.startIso, range.endIso),
      ]);
      if (cancelled) return;
      setFeeds(dayFeeds);
      setCounts(dayCounts);
    });
    return () => {
      cancelled = true;
    };
  }, [babyId, today, refreshKey]);

  return { feeds, counts };
}
