import { useCallback, useEffect, useRef, useState } from "react";

import type { ActivityItem, Logged } from "@/data/repository";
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

/** Five newest rows. Home must not page further. */
export function useRecentActivity(babyId: string, refreshKey: string) {
  const [rows, setRows] = useState<ActivityItem[]>([]);

  useEffect(() => {
    let cancelled = false;
    void getRepository().then(async (repository) => {
      const page = babyId ? await repository.listActivityPage(babyId, HOME_ACTIVITY_CAP, 0) : { rows: [], hasMore: false };
      if (!cancelled) setRows(page.rows.slice(0, HOME_ACTIVITY_CAP));
    });
    return () => {
      cancelled = true;
    };
  }, [babyId, refreshKey]);

  return rows;
}

export function usePagedFeeds(babyId: string, refreshKey: string) {
  return useOffsetPage<Logged<Feed>>(babyId, refreshKey, "feed");
}

export function usePagedDiapers(babyId: string, refreshKey: string) {
  return useOffsetPage<Logged<Diaper>>(babyId, refreshKey, "diaper");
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
