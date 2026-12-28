import { Linking, Pressable } from "react-native";

import { SOURCES } from "@/domain/sources";
import { useT } from "@/state/settings";
import { Body, Card, NavBar, Screen } from "@/ui/layout";
import { Muted, Text } from "@/ui/text";

export default function SourcesScreen() {
  const t = useT();
  return (
    <Screen>
      <NavBar title={t("sources")} />
      <Body>
        <Muted>{t("sourcesIntro")}</Muted>
        {SOURCES.map((source) => (
          <Pressable key={source.id} accessibilityRole="link" onPress={() => void Linking.openURL(source.url)}>
            <Card>
              <Text variant="strong">{source.title}</Text>
              <Muted>{source.detail}</Muted>
              <Text variant="label" tone="sleepText" numberOfLines={1}>
                {source.url}
              </Text>
            </Card>
          </Pressable>
        ))}
        <Muted>{t("whoAttribution")}</Muted>
        <Muted>{t("disclaimer")}</Muted>
      </Body>
    </Screen>
  );
}
