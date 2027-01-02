import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { formatDate } from "@/i18n/format";
import { useAccount } from "@/state/account";
import { useActions } from "@/state/actions";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { syncStatusCopy } from "@/sync/status";
import { Choice } from "@/ui/controls";
import { ChevronRightIcon } from "@/ui/icons";
import { Body, Card, Screen, Section, TabHeader } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";
import { space, useColors } from "@/ui/theme";
import { ThemeToggle } from "@/ui/ThemeToggle";
import { useMinute } from "@/ui/useNow";

export default function SettingsScreen() {
  const { baby } = useLog();
  const { locale, weightUnit, trackSleep, trackTummy, setLocale, setWeightUnit, setTrackSleep, setTrackTummy } = useSettings();
  const account = useAccount();
  const actions = useActions();
  const t = useT();
  const sync = syncStatusCopy(account.phase, account.lastSyncedAt, useMinute());

  return (
    <Screen inTabs>
      <TabHeader title={t("settings")} trailing={<ThemeToggle />} />
      <Body>
        <Card style={styles.links}>
          {baby ? <LinkRow to="/baby" title={baby.name} detail={formatDate(baby.birthDate, locale)} /> : null}
          {baby ? <LinkRow to="/photos" title={t("babyPhotos")} detail={t("photosStay")} /> : null}
          <LinkRow to="/sharing" title={t("sharing")} detail={t(sync.key, sync)} />
          <LinkRow to="/sources" title={t("sources")} detail={t("sourcesHint")} />
        </Card>
        <Section title={t("language")}>
          <Choice
            label={t("language")}
            value={locale}
            onChange={(next) => void actions.attempt(() => setLocale(next))}
            options={[
              { value: "en", label: "English" },
              { value: "ko", label: "한국어" },
            ]}
          />
        </Section>
        <Section title={t("units")}>
          <Choice
            label={t("units")}
            value={weightUnit}
            onChange={(next) => void actions.attempt(() => setWeightUnit(next))}
            options={[
              { value: "kg", label: "kg · cm" },
              { value: "lbs", label: "lb · in" },
            ]}
          />
        </Section>
        <Section title={t("trackSleep")}>
          <Muted>{t("trackSleepHint")}</Muted>
          <Choice
            label={t("trackSleep")}
            value={trackSleep ? "on" : "off"}
            onChange={(next) => void actions.attempt(() => setTrackSleep(next === "on"))}
            options={[
              { value: "off", label: t("off") },
              { value: "on", label: t("on") },
            ]}
          />
        </Section>
        <Section title={t("trackTummy")}>
          <Muted>{t("trackTummyHint")}</Muted>
          <Choice
            label={t("trackTummy")}
            value={trackTummy ? "on" : "off"}
            onChange={(next) => void actions.attempt(() => setTrackTummy(next === "on"))}
            options={[
              { value: "off", label: t("off") },
              { value: "on", label: t("on") },
            ]}
          />
        </Section>
        <Muted>{`${t("appName")} ${Constants.expoConfig?.version ?? ""}\n${t("disclaimer")}`}</Muted>
      </Body>
    </Screen>
  );
}

function LinkRow({ to, title, detail }: { to: string; title: string; detail: string }) {
  const router = useRouter();
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(to)}
      style={({ pressed }) => [styles.link, { opacity: pressed ? 0.6 : 1 }]}
    >
      <View style={styles.fill}>
        <Text variant="strong">{title}</Text>
        <Muted>{detail}</Muted>
      </View>
      <ChevronRightIcon color={colors.textMuted} size={20} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  links: { gap: 0, paddingVertical: space.xs },
  link: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.m, paddingVertical: space.s },
  fill: { flex: 1 },
});
