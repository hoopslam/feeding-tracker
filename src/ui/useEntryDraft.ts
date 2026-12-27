import { useState } from "react";

import type { DraftError, DraftResult } from "@/domain/entryDraft";
import { useAutosave } from "@/ui/useSave";

/**
 * The form state of an entry that is already in the log. Every valid edit saves itself.
 * An invalid one stays on screen with its reason and is not saved.
 */
export function useEntryDraft<Row, Draft>({
  initial,
  apply,
  commit,
}: {
  initial: Draft;
  /** Applies the draft to the row as it is now. Null once the row has been deleted. */
  apply: (draft: Draft) => DraftResult<Row> | null;
  commit: (row: Row) => Promise<void>;
}) {
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<DraftError | null>(null);
  const { schedule, flush, cancel, failed } = useAutosave<Draft>(async (latest) => {
    const row = apply(latest)?.row;
    if (row) await commit(row);
  });

  const change = (patch: Partial<Draft>) => {
    const next = { ...draft, ...patch };
    const problem = apply(next)?.error ?? null;
    setDraft(next);
    setError(problem);
    if (problem) cancel();
    else schedule(next);
  };

  return { draft, change, error, failed, retry: flush, cancel };
}
