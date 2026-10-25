import { useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { FeedEditor } from "@/ui/FeedEditor";
import { NavBar, Screen } from "@/ui/ui";

export default function NewFeedScreen() {
  const app = useApp();
  const router = useRouter();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  if (!baby) return null;
  return (
    <Screen>
      <NavBar title={t("pastFeed")} backLabel={t("back")} onBack={() => router.back()} />
      <FeedEditor
        locale={app.locale}
        householdId={app.householdId}
        babyId={baby.id}
        onSave={app.persistFeed}
      />
    </Screen>
  );
}
