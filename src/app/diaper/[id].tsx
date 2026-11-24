import { useLocalSearchParams, useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { DiaperEditor } from "@/ui/DiaperEditor";
import { confirmAction, Muted, NavBar, Screen } from "@/ui/ui";

export default function DiaperScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const diaperId = Array.isArray(id) ? id[0] : id;
  const app = useApp();
  const router = useRouter();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const diaper = app.diapers.find((item) => item.id === diaperId);
  const baby = app.baby;

  if (!baby) return null;
  if (!diaper) {
    return (
      <Screen>
        <NavBar title={t("edit")} backLabel={t("back")} onBack={() => router.back()} />
        <Muted>{t("missingFeed")}</Muted>
      </Screen>
    );
  }

  return (
    <Screen>
      <NavBar title={t("edit")} backLabel={t("back")} onBack={() => router.back()} />
      <DiaperEditor
        locale={app.locale}
        householdId={app.householdId}
        babyId={baby.id}
        existing={diaper}
        onSave={app.persistDiaper}
        onDelete={() => {
          void confirmAction(t("deleteDiaperTitle"), t("deleteDiaperBody"), t("delete"), t("cancel")).then(async (ok) => {
            if (!ok) return;
            await app.removeDiaper(diaper.id);
            router.back();
          });
        }}
      />
    </Screen>
  );
}
