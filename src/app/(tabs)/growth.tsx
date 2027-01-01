import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { CheckupButton } from "@/ui/CheckupButton";
import { InfoLine } from "@/ui/controls";
import { HeightCard, WeightCard } from "@/ui/GrowthCards";
import { Body, Screen, TabHeader } from "@/ui/layout";
import { NoticedCard, SoFarCard } from "@/ui/NoticedCard";
import { RhythmCard } from "@/ui/RhythmCard";
import { Muted } from "@/ui/text";
import { TodayCard } from "@/ui/TodayCard";
import { TrendsFolder } from "@/ui/TrendsFolder";

/** From now outwards: today, the week, what stands out, then trends, growth, and everything so far. */
export default function DataScreen() {
  const { baby } = useLog();
  const t = useT();
  if (!baby) return null;
  return (
    <Screen inTabs>
      <TabHeader title={t("tabData")} />
      <Body>
        <TodayCard baby={baby} />
        <RhythmCard baby={baby} />
        <NoticedCard baby={baby} />
        <TrendsFolder baby={baby} />
        <WeightCard baby={baby} />
        <HeightCard baby={baby} />
        <InfoLine summary={t("aboutCurves")} detail={t("whoAttribution")} />
        <SoFarCard />
        <CheckupButton baby={baby} />
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}
