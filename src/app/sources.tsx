import { useRouter } from "expo-router";
import { Linking, Pressable, ScrollView, StyleSheet, Text } from "react-native";

import { SOURCES } from "@/domain/sources";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { Card, Disclaimer, Muted, NavBar, Screen, Title } from "@/ui/ui";

export default function SourcesScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);

  return (
    <Screen>
      <NavBar title={t("sourcesTitle")} backLabel={t("back")} onBack={() => router.back()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{t("sourcesTitle")}</Title>
        <Muted>{t("sourcesIntro")}</Muted>
        {SOURCES.map((source) => (
          <Pressable
            key={source.id}
            accessibilityRole="link"
            onPress={() => void Linking.openURL(source.url)}
          >
            <Card>
              <Text style={{ color: colors.ink, fontWeight: "800" }}>{source.title}</Text>
              <Muted>{source.detail}</Muted>
              <Text style={{ color: colors.primaryStrong }}>{source.url}</Text>
            </Card>
          </Pressable>
        ))}
        <Disclaimer text={t("whoAttribution")} />
        <Disclaimer text={t("disclaimerFull")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 12, paddingBottom: 40 },
});
