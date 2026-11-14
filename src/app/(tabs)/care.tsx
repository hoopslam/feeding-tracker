import { Linking, ScrollView, StyleSheet, Text } from "react-native";

import { MILESTONES } from "@/care/milestones";
import { doseNote, doseTitle, KDCA_SCHEDULE_URL, VACCINE_SCHEDULE, type VaccineDose, type VaccineGroup } from "@/care/schedule";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { TimelineCard, type TimelineGroup } from "@/ui/TimelineCard";
import { Disclaimer, Screen } from "@/ui/ui";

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
  const vaccines = VACCINE_SCHEDULE.reduce<{ group: VaccineGroup; items: VaccineDose[] }[]>((list, item) => {
    const last = list[list.length - 1];
    if (!last || last.group !== item.group) list.push({ group: item.group, items: [item] });
    else last.items.push(item);
    return list;
  }, []);
  const vaccineGroups: TimelineGroup[] = vaccines.map((group) => ({
    key: group.group,
    label: t(GROUP_KEY[group.group]),
    rows: group.items.map((item) => ({
      key: item.code,
      title: doseTitle(item, app.locale),
      detail: doseNote(item, app.locale),
    })),
  }));
  const milestoneGroups: TimelineGroup[] = MILESTONES.map((group) => ({
    key: group.age,
    label: t(group.age),
    rows: group.items.map((item) => ({ key: item, title: t(item) })),
  }));

  return (
    <Screen padBottom={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <TimelineCard
          title={t("careVaccines")}
          groups={vaccineGroups}
          footer={
            <>
              <Text accessibilityRole="link" onPress={() => void Linking.openURL(KDCA_SCHEDULE_URL)} style={{ color: colors.primary }}>
                {t("careSource")}
              </Text>
              <Disclaimer text={t("careDisclaimer")} />
            </>
          }
        />
        <TimelineCard
          title={t("milestonesTitle")}
          groups={milestoneGroups}
          footer={
            <>
              <Text style={{ color: colors.muted }}>{t("milestonesSource")}</Text>
              <Disclaimer text={t("milestonesNote")} />
            </>
          }
        />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8, gap: 14 },
});
