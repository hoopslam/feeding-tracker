import { createId } from "@/data/id";
import type { Baby } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { BabyForm, type BabyDraft } from "@/ui/BabyForm";
import { Screen } from "@/ui/ui";

export default function OnboardingScreen() {
  const app = useApp();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);

  const save = async (draft: BabyDraft) => {
    const now = new Date().toISOString();
    const baby: Baby = {
      id: createId(),
      householdId: app.householdId,
      ...draft,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await app.persistBaby(baby);
  };

  return (
    <Screen>
      <BabyForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        submitLabel={t("startLog")}
        onSubmit={save}
      />
    </Screen>
  );
}
