/** At most one running job. Calls that arrive during it collapse into a single follow-up. */
export function createCoalescedQueue(): (job: () => Promise<void>) => Promise<void> {
  let current: Promise<void> | null = null;
  let next: Promise<void> | null = null;

  const run = (job: () => Promise<void>): Promise<void> => {
    if (!current) {
      const started = job().finally(() => {
        if (current === started) current = null;
      });
      current = started;
      return started;
    }
    if (!next) {
      const follow = current
        .catch(() => undefined)
        .then(() => {
          if (next === follow) next = null;
          return run(job);
        });
      next = follow;
    }
    return next;
  };

  return run;
}

/** Local writes and realtime events that arrive together share one sync. */
export const SYNC_BURST_MS = 400;
