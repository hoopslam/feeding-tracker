import { useLocalSearchParams, useRouter } from "expo-router";
import { Pressable, StyleSheet, View } from "react-native";

import { newestMeasurementFirst } from "@/domain/measure";
import { formatDate } from "@/i18n/format";
import { useLog } from "@/state/log";
import { useSettings, useT } from "@/state/settings";
import { Button } from "@/ui/controls";
import { ChevronRightIcon } from "@/ui/icons";
import { Body, NavBar, Screen } from "@/ui/layout";
import { HEIGHT, WEIGHT, type MeasureEntry, type MeasureKind } from "@/ui/measureKinds";
import { Muted, Text } from "@/ui/text";
import { space, useColors } from "@/ui/theme";

/** Every weight or height, newest first. */
export default function MeasureListScreen() {
  const { kind } = useLocalSearchParams<{ kind: string }>();
  return kind === "height" ? <Entries kind={HEIGHT} /> : <Entries kind={WEIGHT} />;
}

function Entries<Row extends MeasureEntry>({ kind }: { kind: MeasureKind<Row> }) {
  const { locale, weightUnit } = useSettings();
  const router = useRouter();
  const colors = useColors();
  const t = useT();
  const rows = [...kind.rows(useLog())].sort(newestMeasurementFirst);
  return (
    <Screen>
      <NavBar title={t(kind.title)} />
      <Body>
        <Button kind="primary" label={t(kind.add)} onPress={() => router.push(`${kind.path}/new`)} />
        {rows.length === 0 ? <Muted>{t("nothingYet")}</Muted> : null}
        <View>
          {rows.map((row) => (
            <Pressable
              key={row.id}
              accessibilityRole="button"
              accessibilityHint={t("opensEntry")}
              onPress={() => router.push(`${kind.path}/${row.id}`)}
              style={[styles.row, { borderColor: colors.border }]}
            >
              <View style={styles.text}>
                <Text variant="strong" tabular>
                  {kind.format(kind.value(row), weightUnit)}
                </Text>
                <Muted>{[formatDate(row.measuredOn, locale), row.note].filter(Boolean).join(" · ")}</Muted>
              </View>
              <ChevronRightIcon color={colors.textMuted} size={20} />
            </Pressable>
          ))}
        </View>
      </Body>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: space.m, borderBottomWidth: 1, paddingVertical: space.s },
  text: { flex: 1 },
});
