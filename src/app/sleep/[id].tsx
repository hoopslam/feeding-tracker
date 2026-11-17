import { Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { TrashIcon } from "@/ui/icons";
import { LiveSleep } from "@/ui/LiveSleep";
import { SleepEditor } from "@/ui/SleepEditor";
import { useColors } from "@/ui/theme";
import { confirmAction, Muted, NavBar, Screen } from "@/ui/ui";

export default function SleepScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const sleepId = Array.isArray(id) ? id[0] : id;
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const sleep = app.sleeps.find((row) => row.id === sleepId);
  const baby = app.baby;
  if (!baby) return null;
  if (!sleep) {
    return (
      <Screen>
        <NavBar title={t("edit")} backLabel={t("back")} onBack={() => router.back()} />
        <Muted>{t("missingFeed")}</Muted>
      </Screen>
    );
  }
  return (
    <Screen>
      <NavBar
        title={sleep.endedAt == null ? t("homeSleep") : t("edit")}
        backLabel={t("back")}
        onBack={() => router.back()}
        trailing={
          sleep.endedAt == null ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("delete")}
              hitSlop={8}
              onPress={() => {
                void confirmAction(t("deleteSleepTitle"), t("deleteSleepBody"), t("delete"), t("cancel")).then(async (ok) => {
                  if (!ok) return;
                  await app.removeSleep(sleep.id);
                  router.back();
                });
              }}
            >
              <TrashIcon color={colors.trash} size={22} />
            </Pressable>
          )
        }
      />
      {sleep.endedAt == null ? (
        <LiveSleep sleep={sleep} locale={app.locale} onSave={app.persistSleep} />
      ) : (
        <SleepEditor
          locale={app.locale}
          householdId={app.householdId}
          babyId={baby.id}
          existing={sleep}
          onSave={app.persistSleep}
        />
      )}
    </Screen>
  );
}
