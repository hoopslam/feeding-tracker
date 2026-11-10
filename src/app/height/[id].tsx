import { useLocalSearchParams, useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { HeightForm } from "@/ui/HeightForm";
import { Muted, NavBar, Screen } from "@/ui/ui";

export default function EditHeightScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const heightId = Array.isArray(id) ? id[0] : id;
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const height = app.heights.find((item) => item.id === heightId);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  if (!height) {
    return (
      <Screen>
        <NavBar title={t("editHeight")} backLabel={t("back")} onBack={() => router.back()} />
        <Muted>{t("missingFeed")}</Muted>
      </Screen>
    );
  }
  return (
    <Screen>
      <NavBar title={t("editHeight")} backLabel={t("back")} onBack={() => router.back()} />
      <HeightForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        householdId={app.householdId}
        babyId={baby.id}
        existing={height}
        onSave={app.persistHeight}
        onDelete={app.removeHeight}
      />
    </Screen>
  );
}
