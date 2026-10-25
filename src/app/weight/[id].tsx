import { useLocalSearchParams, useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { Muted, NavBar, Screen } from "@/ui/ui";
import { WeightForm } from "@/ui/WeightForm";

export default function EditWeightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const weightId = Array.isArray(id) ? id[0] : id;
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const weight = app.weights.find((item) => item.id === weightId);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  if (!weight) {
    return (
      <Screen>
        <NavBar title={t("editWeight")} backLabel={t("back")} onBack={() => router.back()} />
        <Muted>{t("missingFeed")}</Muted>
      </Screen>
    );
  }
  return (
    <Screen>
      <NavBar title={t("editWeight")} backLabel={t("back")} onBack={() => router.back()} />
      <WeightForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        householdId={app.householdId}
        babyId={baby.id}
        existing={weight}
        onSave={app.persistWeight}
        onDelete={app.removeWeight}
      />
    </Screen>
  );
}
