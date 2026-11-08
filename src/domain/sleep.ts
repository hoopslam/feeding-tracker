import { localDayIsoRange } from "@/domain/dates";
import type { Sleep } from "@/domain/types";

export function activeSleep(sleeps: readonly Sleep[]): Sleep | null {
  const open = sleeps.filter((row) => row.deletedAt == null && row.endedAt == null);
  open.sort((a, b) => b.startedAt.localeCompare(a.startedAt) || b.id.localeCompare(a.id));
  return open[0] ?? null;
}

export function startSleep(input: {
  id: string;
  householdId: string;
  babyId: string;
  nowIso: string;
}): Sleep {
  return {
    id: input.id,
    householdId: input.householdId,
    babyId: input.babyId,
    startedAt: input.nowIso,
    endedAt: null,
    note: null,
    createdAt: input.nowIso,
    updatedAt: input.nowIso,
    deletedAt: null,
  };
}

/** Returns null when the end is before the start or either instant is in the future. */
export function withSleepBounds(
  sleep: Sleep,
  startedAt: string,
  endedAt: string | null,
  nowIso: string,
): Sleep | null {
  const startMs = Date.parse(startedAt);
  const nowMs = Date.parse(nowIso);
  if (!Number.isFinite(startMs) || !Number.isFinite(nowMs) || startMs > nowMs) return null;
  if (endedAt != null) {
    const endMs = Date.parse(endedAt);
    if (!Number.isFinite(endMs) || endMs < startMs || endMs > nowMs) return null;
  }
  return { ...sleep, startedAt, endedAt, updatedAt: nowIso };
}

/** Milliseconds of this session that fall inside the local calendar day. No double-counting. */
export function sleepOverlapMs(sleep: Sleep, dateKey: string, nowMs: number): number {
  const { startIso, endIso } = localDayIsoRange(dateKey);
  const start = Date.parse(sleep.startedAt);
  const end = sleep.endedAt ? Date.parse(sleep.endedAt) : nowMs;
  const from = Math.max(start, Date.parse(startIso));
  const to = Math.min(end, Date.parse(endIso));
  if (!Number.isFinite(from) || !Number.isFinite(to) || to <= from) return 0;
  return to - from;
}

export function clipToLocalDay(
  startedAt: string,
  endedAt: string | null,
  dateKey: string,
  nowMs: number,
): { fromMs: number; toMs: number } | null {
  const { startIso, endIso } = localDayIsoRange(dateKey);
  const start = Date.parse(startedAt);
  const end = endedAt ? Date.parse(endedAt) : nowMs;
  const fromMs = Math.max(start, Date.parse(startIso));
  const toMs = Math.min(end, Date.parse(endIso));
  if (!Number.isFinite(fromMs) || !Number.isFinite(toMs) || toMs <= fromMs) return null;
  return { fromMs, toMs };
}
