/**
 * Reads that can overlap, where only the newest may be applied.
 * Sync, app start, and retry all reload the log, and a slow older read must not
 * replace what a newer one showed.
 */
export function createLatestRead<T>(read: () => Promise<T>, apply: (value: T) => void) {
  let newest = 0;
  let running = 0;

  const load = async (): Promise<void> => {
    newest += 1;
    const mine = newest;
    running += 1;
    try {
      const value = await read();
      if (mine === newest) apply(value);
    } finally {
      running -= 1;
    }
  };

  /** Call after a local write: a read already under way may have missed it, so read again. */
  const wrote = (): Promise<void> => (running > 0 ? load() : Promise.resolve());

  return { load, wrote };
}
