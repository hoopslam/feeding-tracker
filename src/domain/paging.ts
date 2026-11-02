/** History lists load 30 rows at a time, then the next 30. */
export const PAGE_SIZE = 30;
export const HOME_PAGE_FIRST = PAGE_SIZE;
export const HOME_PAGE_MORE = PAGE_SIZE;

/** How many rows are on screen after `extraPages` Show more taps. */
export function visibleLimit(extraPages: number): number {
  if (!Number.isInteger(extraPages) || extraPages < 0) throw new Error("extraPages");
  return HOME_PAGE_FIRST + extraPages * HOME_PAGE_MORE;
}

/**
 * LIMIT/OFFSET for one page.
 * Page 0 is the newest 10. Later pages are 20 rows each, continuing older.
 */
export function pageRequest(pageIndex: number): { limit: number; offset: number } {
  if (!Number.isInteger(pageIndex) || pageIndex < 0) throw new Error("pageIndex");
  if (pageIndex === 0) return { limit: HOME_PAGE_FIRST, offset: 0 };
  return {
    limit: HOME_PAGE_MORE,
    offset: HOME_PAGE_FIRST + (pageIndex - 1) * HOME_PAGE_MORE,
  };
}

export type Page<T> = { rows: T[]; hasMore: boolean };

/**
 * The LIMIT/OFFSET contract the Home queries use.
 * `time` is newest-first. Equal times break by id descending, matching SQLite `id desc`.
 */
export function pageDescending<T extends { id: string }>(
  rows: readonly T[],
  limit: number,
  offset: number,
  time: (row: T) => string,
  include: (row: T) => boolean,
): Page<T> {
  if (!Number.isInteger(limit) || limit < 1) throw new Error("limit");
  if (!Number.isInteger(offset) || offset < 0) throw new Error("offset");
  const sorted = rows.filter(include).sort((a, b) => {
    const byTime = time(b).localeCompare(time(a));
    if (byTime !== 0) return byTime;
    return b.id.localeCompare(a.id);
  });
  return {
    rows: sorted.slice(offset, offset + limit),
    hasMore: sorted.length > offset + limit,
  };
}
