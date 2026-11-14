import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { buildBottleFeed, latestBottleDefaults } from "@/domain/feeds";
import type { BottleContents } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, NavBar, Screen, TextField } from "@/ui/ui";

export default function BottleScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [ml, setMl] = useState("90");
  const [contents, setContents] = useState<BottleContents>("formula");
  const initialWhen = isoToLocalParts(new Date().toISOString());
  const [date, setDate] = useState(initialWhen.date);
  const [time, setTime] = useState(initialWhen.time);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const defaults = latestBottleDefaults(app.feeds);
    setMl(String(defaults.ml));
    setContents(defaults.contents);
  }, [app.feeds]);

  if (!baby) return null;
  const amount = Number(ml);

  const save = async () => {
    if (!Number.isFinite(amount) || amount < 1 || amount > 500) {
      setError(t("invalidMl"));
      return;
    }
    let atIso: string;
    try {
      atIso = localDateTimeToIso(date, time);
    } catch {
      setError(t("invalidDate"));
      return;
    }
    if (date > todayDateKey() || Date.parse(atIso) > Date.now()) {
      setError(t("futureDate"));
      return;
    }
    const nowIso = new Date().toISOString();
    const feed = buildBottleFeed({
      id: createId(),
      householdId: app.householdId,
      babyId: baby.id,
      nowIso,
      atIso,
      ml: amount,
      contents,
      note: null,
    });
    await app.persistFeed(feed);
    await app.setSetting("lastBottleMl", String(Math.round(amount)));
    await app.setSetting("lastBottleContents", contents);
    router.back();
  };

  return (
    <Screen>
      <NavBar title={t("bottle")} backLabel={t("back")} onBack={() => router.back()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <FieldLabel>{t("bottleAmount")}</FieldLabel>
        <TextField label={t("bottleAmount")} value={ml} onChangeText={setMl} keyboard="number-pad" />
        <Choice
          value={contents}
          onChange={(value) => setContents(value as BottleContents)}
          options={[
            { value: "breast_milk", label: t("breastMilk") },
            { value: "formula", label: t("formula") },
          ]}
        />
        <DateField
          label={t("feedDate")}
          value={date}
          onChange={setDate}
          locale={app.locale}
          previousLabel={t("dayBefore")}
          nextLabel={t("dayAfter")}
        />
        <TimeField label={t("when")} value={time} onChange={setTime} locale={app.locale} />
        {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
        <BigButton label={t("saveBottle")} background={colors.bottle} color={colors.onAccent} onPress={() => void save()} />
        <Disclaimer text={t("disclaimerShort")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 32 },
});
