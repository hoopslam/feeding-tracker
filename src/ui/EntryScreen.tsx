import { useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState, type ComponentType } from "react";

import { createId } from "@/data/id";
import type { SessionWrite } from "@/data/repository";
import { isIsoDate, todayDateKey } from "@/domain/dates";
import { onEarlierDay, type DraftError, type DraftResult } from "@/domain/entryDraft";
import type { NewRow } from "@/domain/feeds";
import type { MessageKey } from "@/i18n";
import { useActions } from "@/state/actions";
import { useLog, useLogStore, type LogData } from "@/state/log";
import { useT } from "@/state/settings";
import { Problem } from "@/ui/controls";
import { FormActions } from "@/ui/FormActions";
import { Body, NavBar, Screen } from "@/ui/layout";
import { Muted } from "@/ui/text";
import { useColors } from "@/ui/theme";
import { useConfirmDelete } from "@/ui/useConfirmDelete";
import { useGoBack } from "@/ui/useGoBack";
import { useLeaveForm } from "@/ui/useLeaveForm";
import { useSave } from "@/ui/useSave";

export type FieldsProps<Draft> = {
  draft: Draft;
  change: (patch: Partial<Draft>) => void;
  /** The timer is still going, so there is no end or length to edit yet. */
  running: boolean;
};

/** What the shared screen needs to know about feeds, sleep, or changes. */
export type EntryKind<Row extends { id: string; endedAt?: string | null }, Draft> = {
  newTitle: MessageKey;
  editTitle: MessageKey;
  color: "feed" | "change" | "sleep" | "tummy";
  Icon: ComponentType<{ color: string; size?: number }>;
  rows: (log: LogData) => readonly Row[];
  /** An unsaved row and its form, for adding one. */
  create: (seed: NewRow, log: LogData) => { row: Row; draft: Draft };
  toDraft: (row: Row) => Draft;
  /** `isNew` marks a row that has never been saved. */
  apply: (row: Row, draft: Draft, nowIso: string, isNew: boolean) => DraftResult<Row>;
  toWrite: (row: Row) => SessionWrite;
  Fields: ComponentType<FieldsProps<Draft>>;
};

type KindProps<Row extends { id: string; endedAt?: string | null }, Draft> = { kind: EntryKind<Row, Draft> };

/** `/feed/<id>`, `/sleep/<id>`, `/diaper/<id>`, and `/tummy/<id>`. The id `new` adds an entry, to today or to `?day=`. */
export function EntryScreen<Row extends { id: string; endedAt?: string | null }, Draft extends object>({
  kind,
}: KindProps<Row, Draft>) {
  const { id, day } = useLocalSearchParams<{ id: string; day?: string }>();
  const log = useLog();
  const t = useT();
  const row = kind.rows(log).find((item) => item.id === id);
  useLeaveWhenGone(row != null);

  if (id === "new") return <NewEntry kind={kind} day={day} />;
  if (row) return <EditEntry key={row.id} kind={kind} row={row} />;
  return (
    <Screen>
      <NavBar title={t(kind.editTitle)} />
      <Body>
        <Muted>{t("missingEntry")}</Muted>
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

function NewEntry<Row extends { id: string }, Draft extends object>({
  kind,
  day,
}: KindProps<Row, Draft> & { day?: string }) {
  const store = useLogStore();
  // One id for the whole visit, so saving again after a failure cannot add a second entry.
  const [initial] = useState(() => {
    const log = store.current();
    const seed = {
      id: createId(),
      householdId: log.householdId,
      babyId: log.baby?.id ?? "",
      nowIso: new Date().toISOString(),
    };
    const made = kind.create(seed, log);
    const earlier = day != null && isIsoDate(day) && day < todayDateKey();
    return earlier ? { ...made, draft: onEarlierDay(made.draft, day) } : made;
  });
  return (
    <EntryForm
      kind={kind}
      title={kind.newTitle}
      saved={initial.draft}
      apply={(draft) => kind.apply(initial.row, draft, new Date().toISOString(), true)}
      isNew
    />
  );
}

function EditEntry<Row extends { id: string; endedAt?: string | null }, Draft extends object>({
  kind,
  row,
}: KindProps<Row, Draft> & { row: Row }) {
  const actions = useActions();
  const confirmDelete = useConfirmDelete();
  return (
    <EntryForm
      kind={kind}
      title={kind.editTitle}
      saved={kind.toDraft(row)}
      // A change has no end at all, which is not the same as null.
      running={row.endedAt === null}
      apply={(draft) => kind.apply(row, draft, new Date().toISOString(), false)}
      onDelete={() => void confirmDelete().then((yes) => yes && actions.remove(kind.toWrite(row)))}
    />
  );
}

/** The form for a new or a logged entry. Nothing is written until Save. */
function EntryForm<Row extends { id: string }, Draft extends object>({
  kind,
  title,
  saved,
  apply,
  onDelete,
  isNew = false,
  running = false,
}: KindProps<Row, Draft> & {
  title: MessageKey;
  saved: Draft;
  apply: (draft: Draft) => DraftResult<Row>;
  onDelete?: () => void;
  isNew?: boolean;
  running?: boolean;
}) {
  const store = useLogStore();
  const colors = useColors();
  const t = useT();
  const goBack = useGoBack();
  const { save, saving, failed } = useSave();
  // Only what was changed here, so a partner's edit to another field is shown and kept.
  const [edits, setEdits] = useState<Partial<Draft>>({});
  const [error, setError] = useState<DraftError | null>(null);
  const draft = { ...saved, ...edits };
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);
  const leave = useLeaveForm(dirty);

  const submit = async () => {
    if (!dirty && !isNew) return goBack();
    const { row, error: problem } = apply(draft);
    setError(problem);
    if (row && (await save(() => store.commit([kind.toWrite(row)])))) goBack();
  };

  return (
    <Screen>
      <NavBar title={t(title)} icon={<kind.Icon color={colors[`${kind.color}Text`]} size={22} />} onBack={leave} />
      <Body>
        <kind.Fields
          draft={draft}
          running={running}
          change={(patch) => {
            setEdits({ ...edits, ...patch });
            setError(null);
          }}
        />
        <Problem text={error ? t(error) : failed ? t("saveFailed") : null} />
        <FormActions color={kind.color} saving={saving} onSave={() => void submit()} onDelete={onDelete} />
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}
