import { useState } from "react";

import { parseBottleMl } from "@/domain/entryDraft";
import { nextStamp } from "@/domain/stamp";
import type { Feed } from "@/domain/types";
import { useLogStore } from "@/state/log";
import { useAutosave } from "@/ui/useSave";

const STEP_ML = 10;

/**
 * The amount of a running bottle while it is being changed.
 *
 * Typed text wins only while the saved amount is one this field knows about. If the amount
 * changes anywhere else, such as in its form or on the other phone, the text is dropped,
 * so Stop can never put an old amount back.
 */
export function useBottleAmount(feed: Feed) {
  const store = useLogStore();
  const [draft, setDraft] = useState<{ text: string; known: (number | null)[] } | null>(null);
  const autosave = useAutosave<{ bottleMl: number; known: (number | null)[] }>(async ({ bottleMl, known }) => {
    const row = store.current().feeds.find((item) => item.id === feed.id);
    // The floating Stop can end the bottle before this runs. What was typed still counts then,
    // unless the amount was changed somewhere else in between.
    if (!row || row.bottleMl === bottleMl || !known.includes(row.bottleMl)) return;
    const updatedAt = nextStamp(row.updatedAt, new Date().toISOString());
    await store.commit([{ kind: "feed", row: { ...row, bottleMl, updatedAt } }]);
  });

  const typed = draft?.known.includes(feed.bottleMl) ? draft.text : null;
  const text = typed ?? String(feed.bottleMl ?? "");
  const amount = parseBottleMl(text);

  const change = (next: string) => {
    const ml = parseBottleMl(next);
    const known = typed == null ? [feed.bottleMl] : (draft?.known ?? []);
    setDraft({ text: next, known: ml == null ? known : [...known, ml] });
    if (ml == null) autosave.cancel();
    else autosave.schedule({ bottleMl: ml, known });
  };

  return {
    text,
    /** Null while the field is empty or out of range. */
    amount,
    failed: autosave.failed,
    change,
    step: (direction: 1 | -1) =>
      change(String(Math.min(500, Math.max(STEP_ML, (amount ?? feed.bottleMl ?? 0) + direction * STEP_ML)))),
    /** Call before Stop, which saves the amount itself. */
    settle: autosave.cancel,
  };
}
