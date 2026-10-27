import { describe, expect, it } from "vitest";

import { localDayIsoRange } from "@/domain/dates";
import { DIAPER_PAGE_SQL, FEED_PAGE_SQL, assertPage } from "@/data/homeQueries";
import { pageDescending, pageRequest, visibleLimit } from "@/domain/paging";

describe("home list pages", () => {
  it("starts at 10 rows and then pages 20 older rows at a time", () => {
    expect(pageRequest(0)).toEqual({ limit: 10, offset: 0 });
    expect(pageRequest(1)).toEqual({ limit: 20, offset: 10 });
    expect(pageRequest(2)).toEqual({ limit: 20, offset: 30 });
    expect(visibleLimit(0)).toBe(10);
    expect(visibleLimit(2)).toBe(50);
  });

  it("covers the visible window with no gaps or overlap", () => {
    const newestFirst = Array.from({ length: 80 }, (_, index) => index);
    for (const extra of [0, 1, 3]) {
      const combined: number[] = [];
      for (let page = 0; page <= extra; page += 1) {
        const request = pageRequest(page);
        combined.push(...newestFirst.slice(request.offset, request.offset + request.limit));
      }
      expect(combined).toEqual(newestFirst.slice(0, visibleLimit(extra)));
      expect(new Set(combined).size).toBe(combined.length);
    }
  });

  it("rejects a negative page", () => {
    expect(() => pageRequest(-1)).toThrow(/pageIndex/);
    expect(() => visibleLimit(-1)).toThrow(/extraPages/);
    expect(() => assertPage(0, 0)).toThrow(/limit/);
    expect(() => assertPage(10, -1)).toThrow(/offset/);
  });

  it("keeps LIMIT/OFFSET in the feed and diaper queries", () => {
    expect(FEED_PAGE_SQL).toMatch(/deleted_at is null/);
    expect(FEED_PAGE_SQL).toMatch(/order by started_at desc, id desc/);
    expect(FEED_PAGE_SQL).toMatch(/limit \? offset \?/);
    expect(DIAPER_PAGE_SQL).toMatch(/order by at desc, id desc/);
    expect(DIAPER_PAGE_SQL).toMatch(/limit \? offset \?/);
  });

  it("pages newest first, skips deleted rows, and reports another page", () => {
    const rows = [
      { id: "a", at: "2026-10-27T01:00:00.000Z", deleted: false },
      { id: "b", at: "2026-10-27T03:00:00.000Z", deleted: false },
      { id: "c", at: "2026-10-27T02:00:00.000Z", deleted: true },
      { id: "d", at: "2026-10-27T03:00:00.000Z", deleted: false },
      { id: "e", at: "2026-10-26T03:00:00.000Z", deleted: false },
    ];
    const first = pageDescending(rows, 2, 0, (row) => row.at, (row) => !row.deleted);
    expect(first.rows.map((row) => row.id)).toEqual(["d", "b"]);
    expect(first.hasMore).toBe(true);
    const second = pageDescending(rows, 2, 2, (row) => row.at, (row) => !row.deleted);
    expect(second.rows.map((row) => row.id)).toEqual(["a", "e"]);
    expect(second.hasMore).toBe(false);
  });

  it("bounds a local calendar day for the today queries", () => {
    const range = localDayIsoRange("2026-10-27");
    const late = new Date(2026, 9, 27, 23, 59, 0).toISOString();
    const nextMidnight = new Date(2026, 9, 28, 0, 0, 0).toISOString();
    expect(late >= range.startIso && late < range.endIso).toBe(true);
    expect(nextMidnight < range.endIso).toBe(false);
    expect(range.startIso < range.endIso).toBe(true);
  });
});
