import { useEffect, useState } from "react";

import { getRepository } from "@/data/sqliteRepository";
import { localDayIsoRange } from "@/domain/dates";
import { visibleLimit } from "@/domain/paging";
import type { Diaper, Feed } from "@/domain/types";

export function dataStamp(rows: readonly { updatedAt: string }[]): string {
  let max = "";
  for (const row of rows) {
    if (row.updatedAt > max) max = row.updatedAt;
  }
  return `${rows.length}:${max}`;
}

export function usePagedFeeds(babyId: string, refreshKey: string) {
  const [extra, setExtra] = useState(0);
  const [rows, setRows] = useState<Feed[]>([]);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    setExtra(0);
  }, [babyId]);

  useEffect(() => {
    let cancelled = false;
    const limit = visibleLimit(extra);
    void getRepository()
      .then((repository) => repository.listFeedsPage(babyId, limit, 0))
      .then((page) => {
        if (cancelled) return;
        setRows(page.rows);
        setHasMore(page.hasMore);
      });
    return () => {
      cancelled = true;
    };
  }, [babyId, extra, refreshKey]);

  return {
    rows,
    hasMore,
    showMore: () => setExtra((pages) => pages + 1),
  };
}

export function usePagedDiapers(babyId: string, refreshKey: string) {
  const [extra, setExtra] = useState(0);
  const [rows, setRows] = useState<Diaper[]>([]);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    setExtra(0);
  }, [babyId]);

  useEffect(() => {
    let cancelled = false;
    const limit = visibleLimit(extra);
    void getRepository()
      .then((repository) => repository.listDiapersPage(babyId, limit, 0))
      .then((page) => {
        if (cancelled) return;
        setRows(page.rows);
        setHasMore(page.hasMore);
      });
    return () => {
      cancelled = true;
    };
  }, [babyId, extra, refreshKey]);

  return {
    rows,
    hasMore,
    showMore: () => setExtra((pages) => pages + 1),
  };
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
