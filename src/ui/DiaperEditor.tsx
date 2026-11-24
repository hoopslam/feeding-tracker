import { useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { isoToLocalParts, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { createDiaper, POOP_COLORS, stoolColorAsksPediatrician } from "@/domain/diapers";
import type { Diaper, DiaperKind, PoopColor } from "@/domain/types";
import { translate, type Locale, type MessageKey } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { DirtyIcon, WetIcon } from "@/ui/icons";
import { TimeField } from "@/ui/timePicker";
import { useColors, type Colors } from "@/ui/theme";
import { BigButton, Choice, FieldLabel, Text, TextField } from "@/ui/ui";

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
  onDelete?: () => void;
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

  return (
    <View style={styles.content}>
      <Choice
        dense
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
        dense
      />
      <TimeField label={t("when")} value={time} onChange={setTime} locale={locale} dense />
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
        <TextField label={t("note")} value={note} onChangeText={setNote} dense />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} onPress={() => void save()} background={colors.primary} color={colors.onPrimary} />
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t("delete")} onPress={onDelete} style={[styles.delete, { backgroundColor: colors.trash }]}>
          <Text style={{ color: colors.onFill, fontWeight: "800" }}>{t("delete")}</Text>
        </Pressable>
      ) : null}
    </View>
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
  content: { flex: 1, paddingHorizontal: 12, paddingTop: 8, gap: 8 },
  block: { gap: 4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  chip: {
    minHeight: 34,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  bothIcons: { flexDirection: "row", alignItems: "center" },
  dot: { width: 12, height: 12, borderRadius: 6, borderWidth: 1 },
  hint: { fontSize: 13, lineHeight: 18 },
  delete: { marginTop: "auto", minHeight: 48, alignItems: "center", justifyContent: "center", marginHorizontal: -12 },
});
