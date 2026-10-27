import { useRouter } from "expo-router";
import { Pressable, Text } from "react-native";

import { createId } from "@/data/id";
import type { Baby, WeightEntry } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { BabyForm, type BabyDraft } from "@/ui/BabyForm";
import { useColors } from "@/ui/theme";
import { Screen } from "@/ui/ui";

export default function OnboardingScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);

  const save = async (draft: BabyDraft) => {
    const now = new Date().toISOString();
    const baby: Baby = {
      id: createId(),
      householdId: app.householdId,
      name: draft.name,
      sex: draft.sex,
      birthDate: draft.birthDate,
      birthTime: null,
      birthWeightG: draft.birthWeightG,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await app.persistBaby(baby);
    if (draft.currentWeightG != null && draft.currentWeightOn) {
      const entry: WeightEntry = {
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        measuredOn: draft.currentWeightOn,
        weightG: draft.currentWeightG,
        note: null,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      await app.persistWeight(entry);
    }
  };

  return (
    <Screen>
      <BabyForm
        locale={app.locale}
        weightUnit={app.weightUnit}
        submitLabel={t("startLog")}
        askCurrentWeight
        onSubmit={save}
        footer={
          <Pressable accessibilityRole="button" onPress={() => router.push("/settings")}>
            <Text style={{ color: colors.primaryStrong, fontSize: 16, fontWeight: "700" }}>{t("haveHousehold")}</Text>
          </Pressable>
        }
      />
    </Screen>
  );
}
