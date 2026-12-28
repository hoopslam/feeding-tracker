import { latestWeightDelta } from "@/domain/growth";
import { formatHeight, formatWeight, latestMeasurement } from "@/domain/measure";
import type { Baby, HeightEntry, WeightEntry, WeightUnit } from "@/domain/types";
import type { Locale, Translate } from "@/i18n";
import { formatDate, formatDay } from "@/i18n/format";
import type { WeekRow } from "@/ui/weekRows";

/** Plain text to show at a checkup: the latest measurements and the week's averages. No name, since it leaves the app. */
export function checkupSummary({
  baby,
  weights,
  heights,
  week,
  today,
  unit,
  locale,
  t,
}: {
  baby: Baby;
  weights: readonly WeightEntry[];
  heights: readonly HeightEntry[];
  week: { rows: readonly WeekRow[]; from: string; to: string };
  today: string;
  unit: WeightUnit;
  locale: Locale;
  t: Translate;
}): string {
  const weight = latestWeightDelta(baby.birthWeightG, baby.birthDate, weights);
  const height = latestMeasurement(heights);
  const lines = [
    t("summaryTitle", { date: formatDate(today, locale) }),
    "",
    `${t(weights.length > 0 ? "weight" : "birthWeight")}: ${formatWeight(weight.latestG, unit)} (${formatDate(weight.measuredOn, locale)})`,
  ];
  if (height) lines.push(`${t("height")}: ${formatHeight(height.heightCm, unit)} (${formatDate(height.measuredOn, locale)})`);
  if (week.rows.length > 0) {
    lines.push("", t("summaryAverages", { from: formatDay(week.from, locale), to: formatDay(week.to, locale) }));
    for (const { label, value } of week.rows) lines.push(`${label}: ${value}`);
  }
  return [...lines, "", t("disclaimer")].join("\n");
}
