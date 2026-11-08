import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { SleepEditor } from "@/ui/SleepEditor";
import { NavBar, Screen } from "@/ui/ui";

export default function NewSleepScreen() {
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  return (
    <Screen>
      <NavBar title={t("addPastSleep")} backLabel={t("back")} onBack={() => router.back()} />
      <SleepEditor
        locale={app.locale}
        householdId={app.householdId}
        babyId={baby.id}
        existing={null}
        onSave={async (row) => {
          await app.persistSleep({ ...row, id: row.id || createId() });
        }}
      />
    </Screen>
  );
}
