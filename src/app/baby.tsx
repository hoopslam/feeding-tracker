import { useState } from "react";

import { createId } from "@/data/id";
import { latestMeasurement } from "@/domain/measure";
import { nextStamp } from "@/domain/stamp";
import { useLog, useLogStore } from "@/state/log";
import { useT } from "@/state/settings";
import { BabyForm, type BabyDraft } from "@/ui/BabyForm";
import { Body, NavBar, Screen } from "@/ui/layout";
import { WEIGHT } from "@/ui/measureKinds";
import { useGoBack } from "@/ui/useGoBack";

export default function BabyScreen() {
  const { baby, householdId, weights } = useLog();
  const store = useLogStore();
  const t = useT();
  const goBack = useGoBack();
  const [newWeightId] = useState(createId);
  const latest = latestMeasurement(weights);
  if (!baby) return null;

  const save = async ({ currentWeight, ...draft }: BabyDraft) => {
    const nowIso = new Date().toISOString();
    await store.saveBaby({ ...baby, ...draft, updatedAt: nextStamp(baby.updatedAt, nowIso) });
    if (currentWeight) {
      const { grams, measuredOn } = currentWeight;
      // A second weight on the same day corrects the first one.
      const row =
        latest?.measuredOn === measuredOn
          ? { ...latest, weightG: grams, updatedAt: nextStamp(latest.updatedAt, nowIso) }
          : WEIGHT.create({ id: newWeightId, householdId, babyId: baby.id, nowIso }, measuredOn, grams);
      await store.saveWeight(row);
    }
    goBack();
  };

  return (
    <Screen>
      <NavBar title={t("editBaby")} />
      <Body>
        <BabyForm
          baby={baby}
          latestWeightG={latest?.weightG ?? baby.birthWeightG}
          submitLabel={t("save")}
          onSubmit={save}
        />
      </Body>
    </Screen>
  );
}
