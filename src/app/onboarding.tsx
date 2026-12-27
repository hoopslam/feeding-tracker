import { useRouter } from "expo-router";
import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { createId } from "@/data/id";
import { useActions } from "@/state/actions";
import { useLogStore } from "@/state/log";
import { useT } from "@/state/settings";
import { BabyForm, type BabyDraft } from "@/ui/BabyForm";
import { Button } from "@/ui/controls";
import { BottleIcon } from "@/ui/icons";
import { Body, Card, NavBar, Screen } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { radius, space, useColors } from "@/ui/theme";
import { WEIGHT } from "@/ui/measureKinds";

export default function OnboardingScreen() {
  const [starting, setStarting] = useState(false);
  return starting ? <NewLog onBack={() => setStarting(false)} /> : <Welcome onStart={() => setStarting(true)} />;
}

function Welcome({ onStart }: { onStart: () => void }) {
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  return (
    <Screen>
      <Body>
        <View style={styles.intro}>
          <View style={[styles.mark, { backgroundColor: colors.change }]}>
            <BottleIcon color={colors.onAccent} size={40} />
          </View>
          <Text variant="hero" accessibilityRole="header">
            {t("appName")}
          </Text>
          <Text tone="textMuted">{t("welcome")}</Text>
        </View>
        <Card>
          <Text variant="heading">{t("startLog")}</Text>
          <Muted>{t("startLogHint")}</Muted>
          <Button kind="primary" label={t("startLog")} onPress={onStart} />
        </Card>
        <Card>
          <Text variant="heading">{t("joinPartner")}</Text>
          <Muted>{t("joinPartnerHint")}</Muted>
          <Button kind="primary" label={t("enterCode")} onPress={() => router.push("/join")} />
        </Card>
        <Button label={t("haveLog")} onPress={() => router.push("/sharing")} />
      </Body>
    </Screen>
  );
}

function NewLog({ onBack }: { onBack: () => void }) {
  const store = useLogStore();
  const actions = useActions();
  const t = useT();
  // Kept between attempts, so saving again after a failure cannot add a second baby.
  const [ids] = useState(() => ({ baby: createId(), weight: createId() }));

  const save = async ({ currentWeight, ...draft }: BabyDraft) => {
    const nowIso = new Date().toISOString();
    const { householdId } = store.current();
    await store.saveBaby({
      ...draft,
      id: ids.baby,
      householdId,
      birthTime: null,
      createdAt: nowIso,
      updatedAt: nowIso,
      deletedAt: null,
    });
    if (!currentWeight) return;
    const seed = { id: ids.weight, householdId, babyId: ids.baby, nowIso };
    const weight = WEIGHT.create(seed, currentWeight.measuredOn, currentWeight.grams);
    // Home is already open by now, so a failure is reported there.
    await actions.attempt(() => store.saveWeight(weight));
  };

  return (
    <Screen>
      <NavBar title={t("startLog")} onBack={onBack} />
      <Body>
        <BabyForm baby={null} latestWeightG={null} submitLabel={t("startLog")} onSubmit={save} />
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  intro: { gap: space.s, paddingVertical: space.xl },
  mark: {
    width: 72,
    height: 72,
    borderRadius: radius.round,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: space.s,
  },
});
