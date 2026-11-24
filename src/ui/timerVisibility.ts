import { useSyncExternalStore } from "react";

let inlineVisible = false;
const listeners = new Set<() => void>();

export function setInlineTimerVisible(value: boolean): void {
  if (inlineVisible === value) return;
  inlineVisible = value;
  for (const listener of listeners) listener();
}

export function useInlineTimerVisible(): boolean {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => inlineVisible,
  );
}
