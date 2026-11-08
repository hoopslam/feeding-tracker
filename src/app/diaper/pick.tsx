import { useRouter } from "expo-router";
import { memo, useCallback, useRef } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";

import { createId } from "@/data/id";
import { createDiaper } from "@/domain/diapers";
import type { Logged } from "@/data/repository";
import { sincePreviousLabel } from "@/domain/gap";
import type { Diaper, DiaperKind } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { showDiaperToast } from "@/ui/diaperToast";
import { tapHaptic } from "@/ui/haptics";
import { DiaperIcon, DiaperKindMarks } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { Muted, NavBar, Screen } from "@/ui/ui";
import { dataStamp, usePagedDiapers } from "@/ui/useHomeLog";

export default function DiaperPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const busy = useRef(false);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const history = usePagedDiapers(baby?.id ?? "", dataStamp(app.diapers));
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const renderChange = useCallback(
    ({ item }: { item: Logged<Diaper> }) => (
      <ChangeHistoryRow row={item.item} previousAt={item.previousAt} locale={app.locale} onOpen={openRow} />
    ),
    [app.locale, openRow],
  );

  if (!baby) return null;

  const save = async (kind: DiaperKind) => {
    if (busy.current) return;
    busy.current = true;
    tapHaptic();
    try {
      const nowIso = new Date().toISOString();
      const row = createDiaper({
        id: createId(),
        householdId: app.householdId,
        babyId: baby.id,
        kind,
        atIso: nowIso,
        nowIso,
      });
      await app.persistDiaper(row);
      showDiaperToast(row.id);
      router.back();
    } finally {
      busy.current = false;
    }
  };

  return (
    <Screen>
      <NavBar title={t("homeChange")} backLabel={t("close")} onBack={() => router.back()} />
      <FlatList
        data={history.rows}
        keyExtractor={(item) => item.item.id}
        getItemLayout={(_data, index) => ({ length: 72, offset: 72 * index, index })}
        onEndReached={() => {
          if (history.hasMore) history.loadMore();
        }}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.body}
        ListHeaderComponent={
          <View style={styles.header}>
        <KindButton kind="pee" label={t("pee")} background={colors.diaper} color={colors.onAccent} onPress={() => void save("pee")} />
        <KindButton kind="poop" label={t("poop")} background={colors.diaper} color={colors.onAccent} onPress={() => void save("poop")} />
        <KindButton kind="both" label={t("both")} background={colors.diaper} color={colors.onAccent} onPress={() => void save("both")} />
        <Muted>{t("latestActivity")}</Muted>
          </View>
        }
        renderItem={renderChange}
      />
    </Screen>
  );
}

function KindButton({
  kind,
  label,
  background,
  color,
  onPress,
}: {
  kind: DiaperKind;
  label: string;
  background: string;
  color: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.kind, { backgroundColor: background, opacity: pressed ? 0.88 : 1 }]}
    >
      <View style={styles.kindRow}>
        <DiaperKindMarks kind={kind} color={color} size={28} />
        <Text style={[styles.kindText, { color }]}>{label}</Text>
      </View>
    </Pressable>
  );
}

const ROW_HEIGHT = 72;

const ChangeHistoryRow = memo(function ChangeHistoryRow({
  row,
  previousAt,
  locale,
  onOpen,
}: {
  row: Diaper;
  previousAt: string | null;
  locale: "en" | "ko";
  onOpen: (path: string) => void;
}) {
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onOpen(`/diaper/${row.id}`)}
      style={[styles.history, { height: ROW_HEIGHT }]}
    >
      <View style={styles.historyTop}>
        <DiaperIcon color={colors.diaper} size={22} />
        <Text style={{ color: colors.muted, flex: 1 }} numberOfLines={1}>
          {row.kind === "both" ? t("mixed") : t(row.kind)}
        </Text>
      </View>
      <Text style={{ color: colors.muted, fontSize: 12, lineHeight: 16 }} numberOfLines={1}>
        {sincePreviousLabel(locale, "change", previousAt, row.at) ?? ""}
      </Text>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 8 },
  header: { gap: 12, marginBottom: 8 },
  history: { justifyContent: "center", gap: 2 },
  historyTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  kind: { minHeight: 76, borderRadius: 20, alignItems: "center", justifyContent: "center" },
  kindRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  kindText: { fontSize: 22, fontWeight: "800" },
});