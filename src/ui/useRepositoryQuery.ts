import { useEffect, useState } from "react";

import type { Repository } from "@/data/repository";
import { getRepository } from "@/data/sqliteRepository";

/**
 * Reads totals that SQLite adds up. The last result stays on screen while a new one loads,
 * and only the newest read is shown. Memoize `load`; pass the log as `changed` to read again
 * after every write.
 */
export function useRepositoryQuery<T>(load: (repository: Repository) => Promise<T>, changed: unknown): T | null {
  const [result, setResult] = useState<T | null>(null);
  useEffect(() => {
    let stale = false;
    getRepository()
      .then(load)
      .then((value) => {
        if (!stale) setResult(value);
      })
      // A failed read keeps the totals already on screen. Opening the database reports its own error.
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [load, changed]);
  return result;
}
