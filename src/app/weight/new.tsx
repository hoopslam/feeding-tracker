import { useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { NavBar, Screen } from "@/ui/ui";
import { WeightForm } from "@/ui/WeightForm";

export default function NewWeightScreen() {
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  return (
    <Screen>
      <NavBar title={t("addWeight")} backLabel={t("back")} onBack={() => router.back()} />
      <WeightForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        householdId={app.householdId}
        babyId={baby.id}
        onSave={app.persistWeight}
      />
    </Screen>
  );
}
