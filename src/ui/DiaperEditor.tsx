import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { isoToLocalParts, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { createDiaper, POOP_COLORS, stoolColorAsksPediatrician } from "@/domain/diapers";
import type { Diaper, DiaperKind, PoopColor } from "@/domain/types";
import { translate, type Locale, type MessageKey } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { DirtyIcon, TrashIcon, WetIcon } from "@/ui/icons";
import { TimeField } from "@/ui/timePicker";
import { useColors, type Colors } from "@/ui/theme";
import { BigButton, Choice, confirmAction, Disclaimer, FieldLabel, Text, TextField } from "@/ui/ui";

const COLOR_KEY: Record<PoopColor, MessageKey> = {
  yellow: "colorYellow",
  green: "colorGreen",
  brown: "colorBrown",
  black: "colorBlack",
  red: "colorRed",
  white: "colorWhite",
};

function stoolSwatch(colors: Colors): Record<PoopColor, string> {
  return {
    yellow: colors.stoolYellow,
    green: colors.stoolGreen,
    brown: colors.stoolBrown,
    black: colors.stoolBlack,
    red: colors.stoolRed,
    white: colors.stoolWhite,
  };
}

export function DiaperEditor({
  locale,
  householdId,
  babyId,
  existing,
  onSave,
  onDelete,
}: {
  locale: Locale;
  householdId: string;
  babyId: string;
  existing: Diaper;
  onSave: (row: Diaper) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}) {
  const colors = useColors();
  const router = useRouter();
  const t = (key: MessageKey) => translate(locale, key);
  const initial = isoToLocalParts(existing.at);
  const [kind, setKind] = useState<DiaperKind>(existing.kind);
  const [date, setDate] = useState(initial.date);
  const [time, setTime] = useState(initial.time);
  const [color, setColor] = useState<PoopColor | null>(existing.poopColor);
  const [note, setNote] = useState(existing.note ?? "");
  const [error, setError] = useState<string | null>(null);
  const showColor = kind !== "pee";
  const hint = showColor && stoolColorAsksPediatrician(color);

  const save = async () => {
    const nowIso = new Date().toISOString();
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
    const row = createDiaper({
      id: existing.id,
      householdId,
      babyId,
      kind,
      atIso,
      nowIso,
      poopColor: showColor ? color : null,
      note,
      createdAt: existing.createdAt,
    });
    row.createdBy = existing.createdBy;
    await onSave(row);
    router.back();
  };

  const remove = async () => {
    const ok = await confirmAction(t("deleteDiaperTitle"), t("deleteDiaperBody"), t("delete"), t("cancel"));
    if (!ok) return;
    await onDelete(existing.id);
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Choice
        value={kind}
        onChange={(value) => {
          const next = value as DiaperKind;
          setKind(next);
          if (next === "pee") setColor(null);
        }}
        options={[
          { value: "pee", label: t("pee"), icon: (color) => <WetIcon color={color} size={18} /> },
          { value: "poop", label: t("poop"), icon: (color) => <DirtyIcon color={color} size={18} /> },
          {
            value: "both",
            label: t("both"),
            icon: (color) => (
              <View style={styles.bothIcons}>
                <WetIcon color={color} size={16} />
                <DirtyIcon color={color} size={16} />
              </View>
            ),
          },
        ]}
      />
      <DateField
        label={t("feedDate")}
        value={date}
        onChange={setDate}
        locale={locale}
        previousLabel={t("dayBefore")}
        nextLabel={t("dayAfter")}
      />
      <TimeField label={t("when")} value={time} onChange={setTime} locale={locale} />
      {showColor ? (
        <View style={styles.block}>
          <FieldLabel>
            {t("poopColor")} ({t("optional")})
          </FieldLabel>
          <View style={styles.chips}>
            <ColorChip
              label={t("colorNone")}
              selected={color == null}
              swatch={null}
              onPress={() => setColor(null)}
            />
            {POOP_COLORS.map((value) => (
              <ColorChip
                key={value}
                label={t(COLOR_KEY[value])}
                selected={color === value}
                swatch={stoolSwatch(colors)[value]}
                onPress={() => setColor(value)}
              />
            ))}
          </View>
          {hint ? <Text style={[styles.hint, { color: colors.muted }]}>{t("stoolHint")}</Text> : null}
        </View>
      ) : null}
      <View style={styles.block}>
        <FieldLabel>
          {t("note")} ({t("optional")})
        </FieldLabel>
        <TextField label={t("note")} value={note} onChangeText={setNote} />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} onPress={() => void save()} background={colors.primary} color={colors.onPrimary} />
      <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.delete}>
        <TrashIcon color={colors.danger} size={18} />
        <Text style={{ color: colors.danger, fontWeight: "700" }}>{t("delete")}</Text>
      </Pressable>
      <Disclaimer text={t("disclaimerShort")} />
    </ScrollView>
  );
}

function ColorChip({
  label,
  selected,
  swatch,
  onPress,
}: {
  label: string;
  selected: boolean;
  swatch: string | null;
  onPress: () => void;
}) {
  const colors = useColors();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      accessibilityLabel={label}
      onPress={onPress}
      style={[
        styles.chip,
        {
          backgroundColor: selected ? colors.primary : colors.card,
          borderColor: colors.line,
        },
      ]}
    >
      {swatch ? (
        <View
          style={[
            styles.dot,
            { backgroundColor: swatch, borderColor: colors.line },
          ]}
        />
      ) : null}
      <Text style={{ color: selected ? colors.onAccent : colors.ink, fontWeight: "700" }}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  block: { gap: 8 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  chip: {
    minHeight: 44,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  bothIcons: { flexDirection: "row", alignItems: "center" },
  dot: { width: 14, height: 14, borderRadius: 7, borderWidth: 1 },
  hint: { fontSize: 15, lineHeight: 22 },
  delete: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
