import { useState } from "react";

import { todayDateKey } from "@/domain/dates";
import { formatWeightInput, parseWeightToGrams } from "@/domain/measure";
import type { Baby, Sex } from "@/domain/types";
import type { MessageKey } from "@/i18n";
import { useSettings, useT } from "@/state/settings";
import { Button, Choice, Field, Problem, TextField } from "@/ui/controls";
import { DatePicker } from "@/ui/pickers";
import { Muted } from "@/ui/text";
import { useSave } from "@/ui/useSave";

const MAX_NAME = 40;
const MAX_BIRTH_GRAMS = 8000;

export type BabyDraft = Pick<Baby, "name" | "sex" | "birthDate" | "birthWeightG"> & {
  /** Null when it was left alone. */
  currentWeight: { grams: number; measuredOn: string } | null;
};

export function BabyForm({
  baby,
  latestWeightG,
  submitLabel,
  onSubmit,
}: {
  /** Null for a new log. */
  baby: Baby | null;
  latestWeightG: number | null;
  submitLabel: string;
  onSubmit: (draft: BabyDraft) => Promise<void>;
}) {
  const { weightUnit } = useSettings();
  const t = useT();
  const { save, saving, failed } = useSave();
  const today = todayDateKey();
  const savedBirthText = baby ? formatWeightInput(baby.birthWeightG, weightUnit) : "";
  const savedCurrentText = latestWeightG == null ? "" : formatWeightInput(latestWeightG, weightUnit);
  const [name, setName] = useState(baby?.name ?? "");
  const [sex, setSex] = useState<Sex | null>(baby?.sex ?? null);
  const [birthDate, setBirthDate] = useState(baby?.birthDate ?? today);
  const [birthText, setBirthText] = useState(savedBirthText);
  const [currentText, setCurrentText] = useState(savedCurrentText);
  const [measuredOn, setMeasuredOn] = useState(today);
  const [error, setError] = useState<MessageKey | null>(null);
  const unit = weightUnit === "lbs" ? "lb" : "kg";

  const submit = async () => {
    const trimmed = name.trim();
    // A field shows a rounded number, so text that was not touched keeps the exact weight.
    const birthWeightG = baby && birthText === savedBirthText ? baby.birthWeightG : parseWeightToGrams(birthText, weightUnit);
    const currentChanged = currentText.trim() !== savedCurrentText;
    const grams = currentChanged ? parseWeightToGrams(currentText, weightUnit) : null;
    const problem: MessageKey | null =
      trimmed.length < 1 || trimmed.length > MAX_NAME
        ? "invalidName"
        : sex == null
          ? "chooseSex"
          : birthWeightG == null || birthWeightG > MAX_BIRTH_GRAMS || (currentChanged && grams == null)
            ? "invalidWeight"
            : null;
    setError(problem);
    if (problem || sex == null || birthWeightG == null) return;
    const currentWeight =
      grams == null ? null : { grams, measuredOn: measuredOn < birthDate ? birthDate : measuredOn };
    await save(() => onSubmit({ name: trimmed, sex, birthDate, birthWeightG, currentWeight }));
  };

  return (
    <>
      <TextField label={t("babyName")} value={name} onChangeText={setName} maxLength={MAX_NAME} />
      <Field label={t("birthDate")}>
        <DatePicker label={t("birthDate")} value={birthDate} onChange={setBirthDate} />
      </Field>
      <Field label={t("sex")} hint={t("sexHint")}>
        <Choice
          label={t("sex")}
          value={sex}
          onChange={setSex}
          options={[
            { value: "female", label: t("girl") },
            { value: "male", label: t("boy") },
          ]}
        />
      </Field>
      <TextField
        label={`${t("birthWeight")} (${unit})`}
        value={birthText}
        onChangeText={setBirthText}
        keyboardType="decimal-pad"
      />
      <TextField
        label={`${t("currentWeight")} (${unit})`}
        hint={baby ? null : t("optional")}
        value={currentText}
        onChangeText={setCurrentText}
        keyboardType="decimal-pad"
      />
      {!baby && currentText.trim() ? (
        <Field label={t("measuredOn")}>
          <DatePicker
            label={t("measuredOn")}
            value={measuredOn < birthDate ? birthDate : measuredOn}
            min={birthDate}
            onChange={setMeasuredOn}
          />
        </Field>
      ) : null}
      <Problem text={error ? t(error) : failed ? t("saveFailed") : null} />
      <Button kind="primary" label={submitLabel} busy={saving} onPress={() => void submit()} />
      <Muted>{t("disclaimer")}</Muted>
    </>
  );
}
