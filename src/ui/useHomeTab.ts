import type { Session } from "@/domain/session";
import { useSettings, type HomeTab } from "@/state/settings";

const TABS: readonly HomeTab[] = ["feed", "change", "sleep", "all"];

/** Home's tabs and the one that is open, which is not the saved one while that is hidden. */
export function useHomeTab(running: Session | null): { tabs: readonly HomeTab[]; tab: HomeTab } {
  const { trackSleep, homeTab } = useSettings();
  // A partner's phone can start a sleep that this one does not track. It still needs its Stop.
  const showSleep = trackSleep || running?.kind === "sleep";
  return {
    tabs: TABS.filter((kind) => kind !== "sleep" || showSleep),
    tab: homeTab === "sleep" && !showSleep ? "feed" : homeTab,
  };
}
