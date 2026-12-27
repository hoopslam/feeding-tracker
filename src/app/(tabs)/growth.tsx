import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { InfoLine } from "@/ui/controls";
import { DailyChart } from "@/ui/DailyChart";
import { DayClock } from "@/ui/DayClock";
import { HeightCard, WeightCard } from "@/ui/GrowthCards";
import { Body, Screen, TabHeader } from "@/ui/layout";
import { Muted } from "@/ui/text";
import { WeekStats } from "@/ui/WeekStats";

export default function DataScreen() {
  const { baby } = useLog();
  const t = useT();
  if (!baby) return null;
  return (
    <Screen inTabs>
      <TabHeader title={t("tabData")} />
      <Body>
        <WeightCard baby={baby} />
        <WeekStats baby={baby} />
        <DayClock />
        <DailyChart kind="bottle" baby={baby} />
        <DailyChart kind="sleep" baby={baby} />
        <DailyChart kind="change" baby={baby} />
        <HeightCard baby={baby} />
        <InfoLine summary={t("aboutCurves")} detail={t("whoAttribution")} />
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}
