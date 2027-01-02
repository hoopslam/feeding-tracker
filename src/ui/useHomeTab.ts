import type { Session } from "@/domain/session";
import { useSettings, type EntryTab } from "@/state/settings";

const TABS: readonly EntryTab[] = ["feed", "change", "sleep", "tummy"];

/** Home's tabs and the one that is open, which is not the saved one while that is hidden. */
export function useHomeTab(running: Session | null): { tabs: readonly EntryTab[]; tab: EntryTab } {
  const { trackSleep, trackTummy, homeTab } = useSettings();
  // A partner's phone can start one that this phone does not track. It still needs its Stop.
  const hidden = (kind: EntryTab) =>
    running?.kind !== kind && ((kind === "sleep" && !trackSleep) || (kind === "tummy" && !trackTummy));
  return { tabs: TABS.filter((kind) => !hidden(kind)), tab: hidden(homeTab) ? "feed" : homeTab };
}
