import { useMemo } from "react";

import { addDays, todayDateKey } from "@/domain/dates";
import { weekStats } from "@/domain/stats";
import type { Baby } from "@/domain/types";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { useMinute } from "@/ui/useNow";
import { weekRows, type WeekRow } from "@/ui/weekRows";

/** The last seven full days in words, next to the seven before them. */
export function useWeek(baby: Baby): { rows: WeekRow[]; from: string; to: string } {
  const log = useLog();
  const { locale, trackSleep } = useSettings();
  const t = useT();
  const now = useMinute();
  const today = todayDateKey(new Date(now));
  return useMemo(() => {
    const week = (from: string, to: string) => weekStats(log, from < baby.birthDate ? baby.birthDate : from, to, now);
    const [from, to] = [addDays(today, -7), addDays(today, -1)];
    const rows = weekRows(week(from, to), week(addDays(from, -7), addDays(to, -7)), { trackSleep, locale, t });
    return { rows, from: from < baby.birthDate ? baby.birthDate : from, to };
  }, [log, baby.birthDate, today, now, trackSleep, locale, t]);
}
