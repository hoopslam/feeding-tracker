import { useSyncExternalStore } from "react";

export type HomeTab = "feed" | "change" | "sleep";

let homeTab: HomeTab = "feed";
const listeners = new Set<() => void>();

/** Written before the render that shows the inline timer, so the pill can hide in that same render. */
export function setHomeTab(tab: HomeTab): void {
  if (homeTab === tab) return;
  homeTab = tab;
  for (const listener of listeners) listener();
}

export function useHomeTab(): HomeTab {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => homeTab,
  );
}

export function isHomePath(path: string): boolean {
  return path === "/" || path === "/index" || path === "/(tabs)" || path === "/(tabs)/index";
}
