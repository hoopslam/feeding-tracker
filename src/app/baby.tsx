import { useRouter } from "expo-router";

import type { Baby } from "@/domain/types";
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

  const save = async (draft: BabyDraft) => {
    const next: Baby = {
      ...baby,
      name: draft.name,
      sex: draft.sex,
      birthDate: draft.birthDate,
      birthTime: draft.birthTime,
      birthWeightG: draft.birthWeightG,
      updatedAt: new Date().toISOString(),
    };
    await app.persistBaby(next);
    router.back();
  };

  return (
    <Screen>
      <NavBar title={t("editBaby")} backLabel={t("back")} onBack={() => router.back()} />
      <BabyForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        initial={baby}
        submitLabel={t("save")}
        onSubmit={save}
      />
    </Screen>
  );
}
