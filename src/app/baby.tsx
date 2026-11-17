import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import type { Baby, WeightEntry } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { BabyForm, type BabyDraft } from "@/ui/BabyForm";
import { NavBar, Screen } from "@/ui/ui";

export default function EditBabyScreen() {
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  const latest = [...app.weights].sort((a, b) => {
    const byDay = a.measuredOn.localeCompare(b.measuredOn);
    return byDay !== 0 ? byDay : a.updatedAt.localeCompare(b.updatedAt);
  }).at(-1);
  const shownG = latest?.weightG ?? baby.birthWeightG;

  const save = async (draft: BabyDraft) => {
    const next: Baby = {
      ...baby,
      name: draft.name,
      sex: draft.sex,
      birthDate: draft.birthDate,
      birthWeightG: draft.birthWeightG,
      updatedAt: new Date().toISOString(),
    };
    await app.persistBaby(next);
    if (draft.currentWeightG != null && draft.currentWeightG !== shownG) {
      const nowIso = new Date().toISOString();
      const today = todayDateKey();
      const row: WeightEntry =
        latest && latest.measuredOn === today
          ? { ...latest, weightG: draft.currentWeightG, updatedAt: nowIso }
          : {
              id: createId(),
              householdId: baby.householdId,
              babyId: baby.id,
              measuredOn: today,
              weightG: draft.currentWeightG,
              note: null,
              createdAt: nowIso,
              updatedAt: nowIso,
              deletedAt: null,
            };
      await app.persistWeight(row);
    }
    router.back();
  };

  return (
    <Screen>
      <NavBar title={t("editBaby")} backLabel={t("back")} onBack={() => router.back()} />
      <BabyForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        initial={baby}
        latestWeightG={shownG}
        submitLabel={t("save")}
        onSubmit={save}
      />
    </Screen>
  );
}
