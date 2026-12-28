import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { CheckupButton } from "@/ui/CheckupButton";
import { InfoLine } from "@/ui/controls";
import { DailyChart } from "@/ui/DailyChart";
import { DayClock } from "@/ui/DayClock";
import { HeightCard, WeightCard } from "@/ui/GrowthCards";
import { Body, Screen, TabHeader } from "@/ui/layout";
import { TodayStats, WeekStats } from "@/ui/StatCards";
import { Muted } from "@/ui/text";

export default function DataScreen() {
  const { baby } = useLog();
  const { trackSleep } = useSettings();
  const t = useT();
  if (!baby) return null;
  return (
    <Screen inTabs>
      <TabHeader title={t("tabData")} />
      <Body>
        <WeekStats baby={baby} />
        <TodayStats />
        <WeightCard baby={baby} />
        <HeightCard baby={baby} />
        <DayClock />
        <DailyChart kind="bottle" baby={baby} />
        {trackSleep ? <DailyChart kind="sleep" baby={baby} /> : null}
        <DailyChart kind="change" baby={baby} />
        <InfoLine summary={t("aboutCurves")} detail={t("whoAttribution")} />
        <CheckupButton baby={baby} />
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}
