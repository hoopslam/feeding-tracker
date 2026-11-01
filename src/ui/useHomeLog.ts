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

export type ActivityItem =
  | { kind: "feed"; at: string; feed: Feed }
  | { kind: "diaper"; at: string; diaper: Diaper };

export function usePagedActivity(babyId: string, refreshKey: string) {
  const [extra, setExtra] = useState(0);
  const [rows, setRows] = useState<ActivityItem[]>([]);
  const [hasMore, setHasMore] = useState(false);

  useEffect(() => {
    setExtra(0);
  }, [babyId]);

  useEffect(() => {
    let cancelled = false;
    const limit = visibleLimit(extra);
    void getRepository()
      .then((repository) =>
        Promise.all([repository.listFeedsPage(babyId, limit, 0), repository.listDiapersPage(babyId, limit, 0)]),
      )
      .then(([feeds, diapers]) => {
        if (cancelled) return;
        const merged: ActivityItem[] = [
          ...feeds.rows.map((feed) => ({ kind: "feed" as const, at: feed.startedAt, feed })),
          ...diapers.rows.map((diaper) => ({ kind: "diaper" as const, at: diaper.at, diaper })),
        ].sort((a, b) => b.at.localeCompare(a.at) || (a.kind === "feed" ? a.feed.id : a.diaper.id).localeCompare(b.kind === "feed" ? b.feed.id : b.diaper.id));
        setRows(merged.slice(0, limit));
        setHasMore(feeds.hasMore || diapers.hasMore || merged.length > limit);
      });
    return () => {
      cancelled = true;
    };
  }, [babyId, extra, refreshKey]);

  return { rows, hasMore, showMore: () => setExtra((pages) => pages + 1) };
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
