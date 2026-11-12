import { Linking, ScrollView, StyleSheet, Text, View } from "react-native";

import { doseNote, doseTitle, KDCA_SCHEDULE_URL, VACCINE_SCHEDULE, type VaccineDose, type VaccineGroup } from "@/care/schedule";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { Disclaimer, Muted, Screen, Title } from "@/ui/ui";

const GROUP_KEY: Record<VaccineGroup, Parameters<typeof translate>[1]> = {
  birth: "groupBirth",
  "4w": "group4w",
  "1": "group1",
  "2": "group2",
  "4": "group4",
  "6": "group6",
  "6b": "group6b",
  "12": "group12",
  "13": "group13",
  "15": "group15",
  "18": "group18",
  "24": "group24",
};

export default function CareScreen() {
  const app = useApp();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const groups = VACCINE_SCHEDULE.reduce<{ group: VaccineGroup; items: VaccineDose[] }[]>((list, item) => {
    const last = list[list.length - 1];
    if (!last || last.group !== item.group) list.push({ group: item.group, items: [item] });
    else last.items.push(item);
    return list;
  }, []);

  return (
    <Screen padBottom={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{t("careVaccines")}</Title>
        {groups.map((group) => (
          <View key={group.group}>
            <View style={styles.date}>
              <View style={[styles.rule, { backgroundColor: colors.line }]} />
              <Text style={{ color: colors.ink, fontWeight: "800", fontSize: 13 }}>{t(GROUP_KEY[group.group])}</Text>
              <View style={[styles.rule, { backgroundColor: colors.line }]} />
            </View>
            {group.items.map((item) => {
              const note = doseNote(item, app.locale);
              return (
                <View key={item.code} style={styles.row}>
                  <Text style={{ color: colors.ink, fontWeight: "700" }}>{doseTitle(item, app.locale)}</Text>
                  {note ? <Muted>{note}</Muted> : null}
                </View>
              );
            })}
          </View>
        ))}
        <PressableLink url={KDCA_SCHEDULE_URL} label={t("careSource")} />
        <Disclaimer text={t("careDisclaimer")} />
      </ScrollView>
    </Screen>
  );
}

function PressableLink({ url, label }: { url: string; label: string }) {
  const colors = useColors();
  return (
    <Text accessibilityRole="link" onPress={() => void Linking.openURL(url)} style={{ color: colors.primary }}>
      {label}
    </Text>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
  date: { height: 28, flexDirection: "row", alignItems: "center", gap: 8 },
  rule: { flex: 1, height: 1 },
  row: { minHeight: 48, justifyContent: "center", gap: 2 },
});
