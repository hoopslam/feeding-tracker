import { useEffect, useState } from "react";
import { AppState } from "react-native";

/** Wall clock for a running feed. Elapsed time is still `now − startedAt`. */
export function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const tick = setInterval(() => setNow(Date.now()), 1000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(Date.now());
    });
    return () => {
      clearInterval(tick);
      subscription.remove();
    };
  }, [active]);
  return now;
}

/** Minute clock for "ago" labels. One timer per screen, plus a refresh when the app returns. */
export function useCoarseNow(): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    const subscription = AppState.addEventListener("change", (state) => {
      if (state === "active") setNow(Date.now());
    });
    return () => {
      clearInterval(tick);
      subscription.remove();
    };
  }, []);
  return now;
}
