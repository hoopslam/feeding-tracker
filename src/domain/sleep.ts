import { localDayIsoRange } from "@/domain/dates";
import type { NewRow } from "@/domain/feeds";
import type { Sleep } from "@/domain/types";

export function startSleep(input: NewRow): Sleep {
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

/** The part of a session inside one local day. Null when they do not overlap. */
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
