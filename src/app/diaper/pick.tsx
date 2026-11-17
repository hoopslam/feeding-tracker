import { useRouter } from "expo-router";
import { useCallback, useMemo, useRef } from "react";
import { FlatList, Pressable, StyleSheet, View } from "react-native";

import { createId } from "@/data/id";
import { todayDateKey } from "@/domain/dates";
import { createDiaper } from "@/domain/diapers";
import { activeSleep } from "@/domain/sleep";
import type { Diaper, DiaperKind } from "@/domain/types";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { showDiaperToast } from "@/ui/diaperToast";
import { tapHaptic } from "@/ui/haptics";
import { ActivityRow, activityLayouts } from "@/ui/ActivityRow";
import { DiaperKindMarks } from "@/ui/icons";
import { useColors } from "@/ui/theme";
import { useCoarseNow } from "@/ui/useNow";
import { Muted, NavBar, Screen, Text } from "@/ui/ui";
import { dataStamp, usePagedDiapers } from "@/ui/useHomeLog";

export default function DiaperPickScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const baby = app.baby;
  const busy = useRef(false);
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const history = usePagedDiapers(baby?.id ?? "", dataStamp(app.diapers));
  const now = useCoarseNow();
  const openRow = useCallback((path: string) => {
    router.push(path);
  }, [router]);
  const layouts = useMemo(() => activityLayouts(history.rows.map((item) => item.at), true), [history.rows]);
  const renderChange = useCallback(
    ({ item, index }: { item: Diaper; index: number }) => (
      <ActivityRow
        item={{ kind: "diaper", at: item.at, diaper: item }}
        now={now}
        locale={app.locale}
        today={todayDateKey(new Date(now))}
        onOpen={openRow}
        newerAt={history.rows[index - 1]?.at}
        gaps
        gapKind="change"
      />
    ),
    [app.locale, history.rows, now, openRow],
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
      const sleeping = activeSleep(app.sleeps);
      const ended =
        sleeping && Date.parse(nowIso) >= Date.parse(sleeping.startedAt)
          ? [{ kind: "sleep" as const, row: { ...sleeping, endedAt: nowIso, updatedAt: nowIso } }]
          : [];
      await app.persistBatch([...ended, { kind: "diaper", row }]);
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
        keyExtractor={(item) => item.id}
        getItemLayout={(_data, index) => {
          const row = layouts[index];
          return row ? { length: row.length, offset: row.offset, index } : { length: 0, offset: 0, index };
        }}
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

const styles = StyleSheet.create({
  body: { padding: 20, paddingBottom: 8 },
  header: { gap: 12, marginBottom: 8 },
  kind: { minHeight: 76, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  kindRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  kindText: { fontSize: 22, fontWeight: "800" },
});