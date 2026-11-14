import { useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { HeightForm } from "@/ui/HeightForm";
import { NavBar, Screen } from "@/ui/ui";

export default function NewHeightScreen() {
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  return (
    <Screen>
      <NavBar title={t("addHeight")} backLabel={t("back")} onBack={() => router.back()} />
      <HeightForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        householdId={app.householdId}
        babyId={baby.id}
        onSave={app.persistHeight}
      />
    </Screen>
  );
}
