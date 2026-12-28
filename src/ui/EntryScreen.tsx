import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentType } from "react";

import { createId } from "@/data/id";
import type { SessionWrite } from "@/data/repository";
import type { DraftError, DraftResult } from "@/domain/entryDraft";
import type { NewRow } from "@/domain/feeds";
import { canContinue, type Session } from "@/domain/session";
import type { MessageKey } from "@/i18n";
import { useActions } from "@/state/actions";
import { useLog, useLogStore, type LogData } from "@/state/log";
import { useT } from "@/state/settings";
import { Button, Problem } from "@/ui/controls";
import { Body, NavBar, Screen } from "@/ui/layout";
import { SessionPanel } from "@/ui/SessionPanel";
import { Muted } from "@/ui/text";
import { useEntryDraft } from "@/ui/useEntryDraft";
import { useGoBack } from "@/ui/useGoBack";
import { useSave } from "@/ui/useSave";

export type FieldsProps<Draft> = { draft: Draft; change: (patch: Partial<Draft>) => void };

/** What the shared screen needs to know about feeds, sleep, or changes. */
export type EntryKind<Row extends { id: string; endedAt?: string | null }, Draft> = {
  newTitle: MessageKey;
  editTitle: MessageKey;
  rows: (log: LogData) => readonly Row[];
  /** An unsaved row and its form, for adding something from the past. */
  create: (seed: NewRow, log: LogData) => { row: Row; draft: Draft };
  toDraft: (row: Row) => Draft;
  /** `isNew` marks a row that has never been saved. */
  apply: (row: Row, draft: Draft, nowIso: string, isNew: boolean) => DraftResult<Row>;
  toWrite: (row: Row) => SessionWrite;
  /** Null for a change, which has no timer. */
  toSession: (row: Row) => Session | null;
  Fields: ComponentType<FieldsProps<Draft>>;
};

type KindProps<Row extends { id: string; endedAt?: string | null }, Draft> = { kind: EntryKind<Row, Draft> };

/** `/feed/<id>`, `/sleep/<id>`, and `/diaper/<id>`. The id `new` adds a past entry. */
export function EntryScreen<Row extends { id: string; endedAt?: string | null }, Draft>({
  kind,
}: KindProps<Row, Draft>) {
  const { id } = useLocalSearchParams<{ id: string }>();
  const log = useLog();
  const t = useT();
  const row = kind.rows(log).find((item) => item.id === id);
  const isNew = id === "new";
  const session = row ? kind.toSession(row) : null;
  useLeaveWhenGone(row != null);

  return (
    <Screen>
      <NavBar title={t(isNew ? kind.newTitle : session && row?.endedAt == null ? "timer" : kind.editTitle)} />
      <Body>
        {isNew ? (
          <NewEntry kind={kind} />
        ) : !row ? (
          <Muted>{t("missingEntry")}</Muted>
        ) : session && row.endedAt == null ? (
          <SessionPanel session={session} />
        ) : (
          <EditEntry key={row.id} kind={kind} row={row} />
        )}
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}

/** Goes back once the entry on screen is deleted, here or on the other phone. */
function useLeaveWhenGone(present: boolean): void {
  const goBack = useGoBack();
  const seen = useRef(false);
  useEffect(() => {
    if (present) seen.current = true;
    else if (seen.current) goBack();
  }, [present, goBack]);
}

function NewEntry<Row extends { id: string }, Draft>({ kind }: KindProps<Row, Draft>) {
  const store = useLogStore();
  const t = useT();
  const goBack = useGoBack();
  const { save, saving, failed } = useSave();
  // One id for the whole visit, so saving again after a failure cannot add a second entry.
  const [initial] = useState(() => {
    const log = store.current();
    const seed = {
      id: createId(),
      householdId: log.householdId,
      babyId: log.baby?.id ?? "",
      nowIso: new Date().toISOString(),
    };
    return kind.create(seed, log);
  });
  const [draft, setDraft] = useState(initial.draft);
  const [error, setError] = useState<DraftError | null>(null);

  const submit = async () => {
    const result = kind.apply(initial.row, draft, new Date().toISOString(), true);
    setError(result.error);
    const { row } = result;
    if (row && (await save(() => store.commit([kind.toWrite(row)])))) goBack();
  };

  return (
    <>
      <kind.Fields draft={draft} change={(patch) => setDraft({ ...draft, ...patch })} />
      <Problem text={error ? t(error) : failed ? t("saveFailed") : null} />
      <Button kind="primary" label={t("save")} busy={saving} onPress={() => void submit()} />
    </>
  );
}

function EditEntry<Row extends { id: string }, Draft>({ kind, row }: KindProps<Row, Draft> & { row: Row }) {
  const log = useLog();
  const store = useLogStore();
  const actions = useActions();
  const t = useT();
  const savedRow = () => kind.rows(store.current()).find((item) => item.id === row.id);
  const { draft, change, error, failed, retry, cancel } = useEntryDraft<Row, Draft>({
    initial: kind.toDraft(row),
    apply: (next) => {
      const saved = savedRow();
      return saved ? kind.apply(saved, next, new Date().toISOString(), false) : null;
    },
    commit: (next) => store.commit([kind.toWrite(next)]),
  });
  const session = kind.toSession(row);

  /** Saves the edits above first, so the timer carries on with them. */
  const resume = async () => {
    await retry();
    const saved = savedRow();
    const latest = saved && kind.toSession(saved);
    if (latest) await actions.continueSession(latest);
  };

  return (
    <>
      <kind.Fields draft={draft} change={change} />
      <Problem text={error ? t(error) : failed ? t("saveFailed") : null} />
      {failed && !error ? <Button label={t("tryAgain")} onPress={() => void retry()} /> : null}
      {session && canContinue(log, session) ? (
        <Button
          kind={session.kind}
          label={t("continueTimer")}
          onPress={() => void resume()}
        />
      ) : null}
      <Button
        kind="danger"
        label={t("deleteEntry")}
        onPress={() => {
          cancel();
          void actions.remove(kind.toWrite(row));
        }}
      />
    </>
  );
}
