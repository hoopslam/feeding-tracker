import { useState } from "react";
import { Share } from "react-native";

import { todayDateKey } from "@/domain/dates";
import type { Baby } from "@/domain/types";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { checkupSummary } from "@/ui/checkupSummary";
import { Button, Problem } from "@/ui/controls";
import { useWeek } from "@/ui/useWeek";
import { ShareIcon } from "@/ui/icons";

/** Hands the numbers for a doctor's visit to another app through the system share sheet. */
export function CheckupButton({ baby }: { baby: Baby }) {
  const { weights, heights } = useLog();
  const { locale, weightUnit } = useSettings();
  const t = useT();
  const week = useWeek(baby);
  const [failed, setFailed] = useState(false);

  const share = async () => {
    setFailed(false);
    const today = todayDateKey();
    const message = checkupSummary({ baby, weights, heights, week, today, unit: weightUnit, locale, t });
    try {
      await Share.share({ message });
    } catch (error) {
      // Closing the sheet in a browser is reported as an error.
      if (!(error instanceof Error && error.name === "AbortError")) setFailed(true);
    }
  };

  return (
    <>
      <Button label={t("shareSummary")} icon={(color) => <ShareIcon color={color} size={18} />} onPress={() => void share()} />
      <Problem text={failed ? t("shareFailed") : null} />
    </>
  );
}
