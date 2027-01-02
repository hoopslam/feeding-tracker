import { useMemo } from "react";

import { addDays, todayDateKey } from "@/domain/dates";
import { weekStats, type WeekStats } from "@/domain/stats";
import type { Baby } from "@/domain/types";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { useMinute } from "@/ui/useNow";
import { weekRows, type WeekRow } from "@/ui/weekRows";

/** The last seven full days, next to the seven before them, as numbers and in words. */
export function useWeek(baby: Baby): { rows: WeekRow[]; stats: WeekStats; before: WeekStats; from: string; to: string } {
  const log = useLog();
  const { locale, trackSleep, trackTummy } = useSettings();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  return useMemo(() => {
    const week = (from: string, to: string) => weekStats(log, from < baby.birthDate ? baby.birthDate : from, to, now);
    const [from, to] = [addDays(today, -7), addDays(today, -1)];
    const stats = week(from, to);
    const before = week(addDays(from, -7), addDays(to, -7));
    const rows = weekRows(stats, before, { trackSleep, trackTummy, locale, t });
    return { rows, stats, before, from: from < baby.birthDate ? baby.birthDate : from, to };
  }, [log, baby.birthDate, today, now, trackSleep, trackTummy, locale, t]);
}
