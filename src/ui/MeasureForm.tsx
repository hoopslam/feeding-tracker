import { useState } from "react";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import { nextStamp } from "@/domain/stamp";
import type { MessageKey } from "@/i18n";
import { useActions } from "@/state/actions";
import { useLogStore } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { Field, Problem, TextField } from "@/ui/controls";
import type { MeasureEntry, MeasureKind } from "@/ui/measureKinds";
import { FormActions } from "@/ui/FormActions";
import { NoteIcon } from "@/ui/icons";
import { DatePicker } from "@/ui/pickers";
import { useConfirmDelete } from "@/ui/useConfirmDelete";
import { useGoBack } from "@/ui/useGoBack";
import { useSave } from "@/ui/useSave";

/** Adds or edits one weight or height. */
export function MeasureForm<Row extends MeasureEntry>({ kind, row }: { kind: MeasureKind<Row>; row: Row | null }) {
  const store = useLogStore();
  const actions = useActions();
  const { weightUnit } = useSettings();
  const t = useT();
  const goBack = useGoBack();
  const { save, saving, failed } = useSave();
  const [id] = useState(() => row?.id ?? createId());
  const shown = row ? kind.toInput(kind.value(row), weightUnit) : "";
  const [date, setDate] = useState(row?.measuredOn ?? todayDateKey());
  const [text, setText] = useState(shown);
  const [note, setNote] = useState(row?.note ?? "");
  const confirmDelete = useConfirmDelete();
  const [error, setError] = useState<MessageKey | null>(null);

  const submit = async () => {
    // The field shows a rounded number, so text that was not touched keeps the exact value.
    const value = row && text === shown ? kind.value(row) : kind.parse(text, weightUnit);
    const problem = date > todayDateKey() ? "futureDate" : value == null ? kind.invalid : null;
    setError(problem);
    if (problem || value == null) return;
    const nowIso = new Date().toISOString();
    const { householdId, baby } = store.current();
    const next = {
      ...(row ? kind.withValue(row, value) : kind.create({ id, householdId, babyId: baby?.id ?? "", nowIso }, date, value)),
      measuredOn: date,
      note: note.trim() || null,
      updatedAt: row ? nextStamp(row.updatedAt, nowIso) : nowIso,
    };
    if (await save(() => kind.save(store, next))) goBack();
  };

  const remove = async (saved: NonNullable<typeof row>) => {
    if ((await confirmDelete()) && (await kind.remove(actions, saved))) goBack();
  };

  return (
    <>
      <TextField
        label={`${t(kind.title)} (${kind.unit(weightUnit)})`}
        value={text}
        onChangeText={setText}
        keyboardType="decimal-pad"
      />
      <Field label={t("measuredOn")}>
        <DatePicker label={t("measuredOn")} value={date} onChange={setDate} />
      </Field>
      <TextField Icon={NoteIcon} label={t("note")} value={note} onChangeText={setNote} />
      <Problem text={error ? t(error) : failed ? t("saveFailed") : null} />
      <FormActions saving={saving} onSave={() => void submit()} onDelete={row ? () => void remove(row) : undefined} />
    </>
  );
}
