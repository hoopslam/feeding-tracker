import { useCallback, useEffect, useRef, useState } from "react";

const AUTOSAVE_DELAY_MS = 400;

/** One explicit Save. A second tap while the first is still saving is ignored. */
export function useSave() {
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const save = useCallback(async (task: () => Promise<void>): Promise<boolean> => {
    if (busy.current) return false;
    busy.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await task();
      return true;
    } catch {
      setFailed(true);
      return false;
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }, []);

  return { save, saving, failed };
}

/**
 * Saves the latest draft shortly after typing pauses, one save at a time and in order.
 * Leaving the screen saves what is still waiting. A failed draft is kept for `retry`.
 */
export function useAutosave<T>(persist: (draft: T) => Promise<void>) {
  const [failed, setFailed] = useState(false);
  const persistRef = useRef(persist);
  const waiting = useRef<{ draft: T } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const queue = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    persistRef.current = persist;
  });

  const flush = useCallback((): Promise<void> => {
    clearTimeout(timer.current);
    queue.current = queue.current.then(async () => {
      const next = waiting.current;
      if (!next) return;
      waiting.current = null;
      try {
        await persistRef.current(next.draft);
        setFailed(false);
      } catch {
        waiting.current ??= next;
        setFailed(true);
      }
    });
    return queue.current;
  }, []);

  const schedule = useCallback(
    (draft: T) => {
      waiting.current = { draft };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => void flush(), AUTOSAVE_DELAY_MS);
    },
    [flush],
  );

  /** Forgets an unsaved draft, for example because the entry is being deleted. */
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    waiting.current = null;
  }, []);

  useEffect(() => () => void flush(), [flush]);

  return { schedule, flush, cancel, failed };
}
