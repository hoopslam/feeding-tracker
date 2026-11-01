import { calendarDaysBetween, todayDateKey } from "@/domain/dates";
import { feedsOnDate, summarizeFeeds } from "@/domain/feeds";
import { latestWeighIn } from "@/domain/growth";
import { feedContext } from "@/domain/ranges";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { Card, InfoLine } from "@/ui/ui";
import { useNow } from "@/ui/useNow";

/** Published ranges for today. Lives on Growth; Home links here. */
export function FeedContextCard() {
  const app = useApp();
  const now = useNow(false);
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  if (!baby) return null;

  const today = todayDateKey(new Date(now));
  const ageDays = Math.max(0, calendarDaysBetween(baby.birthDate, today));
  const latest = latestWeighIn(app.weights);
  const weightG = latest?.weightG ?? baby.birthWeightG;
  const context = feedContext(ageDays, weightG);
  const todayFeeds = feedsOnDate(app.feeds, today);
  const summary = summarizeFeeds(todayFeeds, now);

  const feedLabel =
    context.feedsNote === "early"
      ? t("contextFeedsEarly")
      : context.feedsNote === "sixToTwelve"
        ? t("contextFeedsSix")
        : t("contextFeedsDemand");
  const feedBody =
    context.feedsNote === "early"
      ? t("contextFeedsEarlyBody")
      : context.feedsNote === "sixToTwelve"
        ? t("contextFeedsSixBody")
        : t("contextFeedsDemandBody");
  const perFeed = context.formulaPerFeed
    ? `${t("contextPerFeed")}: ${context.formulaPerFeed.min}–${context.formulaPerFeed.max} ml. ${
        context.formulaPerFeed.era === "firstWeek"
          ? t("contextPerFeedWeek")
          : context.formulaPerFeed.era === "sixMonths"
            ? t("contextPerFeedSix")
            : t("contextPerFeedMonth")
      }`
    : "";
  const detail = [
    `${feedLabel}: ${t("countUnit", { count: summary.feedCount })}. ${
      context.feedsPerDay ? `${context.feedsPerDay.min}–${context.feedsPerDay.max}. ` : ""
    }${feedBody}`,
    `${t("contextBottleDay")}: ${summary.bottleMl} ml. ${Math.round(context.formulaPerDayMl)} ml. ${t("contextBottleDayBody")}`,
    perFeed,
    context.formulaEveryHours
      ? `${t("contextInterval")} ${context.formulaEveryHours.min}–${context.formulaEveryHours.max} h. ${t("contextIntervalBody")}`
      : "",
    t("contextFormulaOnly"),
    t("whoAttribution"),
  ]
    .filter(Boolean)
    .join("\n");

  return (
    <Card>
      <InfoLine summary={t("contextTitle")} detail={detail} />
    </Card>
  );
}

