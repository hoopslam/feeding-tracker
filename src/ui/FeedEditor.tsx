import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { buildBottleFeed, buildPastBreastFeed, sideTotalsMs } from "@/domain/feeds";
import type { BottleContents, Feed, FeedKind, Side } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, Disclaimer, FieldLabel, TextField, confirmAction } from "@/ui/ui";

export function FeedEditor({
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
  existing?: Feed | null;
  onSave: (feed: Feed) => Promise<void>;
  onDelete?: (id: string) => Promise<void>;
}) {
  const colors = useColors();
  const router = useRouter();
  const t = (key: Parameters<typeof translate>[1]) => translate(locale, key);
  const initialParts = existing ? isoToLocalParts(existing.startedAt) : null;
  const initialTotals = existing?.kind === "breast" ? sideTotalsMs(existing, Date.now()) : null;
  const [kind, setKind] = useState<FeedKind>(existing?.kind ?? "breast");
  const [date, setDate] = useState(initialParts?.date ?? todayDateKey());
  const [time, setTime] = useState(initialParts?.time ?? isoToLocalParts(new Date().toISOString()).time);
  const [firstSide, setFirstSide] = useState<Side>(existing?.segments[0]?.side ?? "left");
  const [leftMin, setLeftMin] = useState(initialTotals ? String(Math.round(initialTotals.left / 60_000)) : "");
  const [rightMin, setRightMin] = useState(initialTotals ? String(Math.round(initialTotals.right / 60_000)) : "");
  const [ml, setMl] = useState(existing?.bottleMl ? String(existing.bottleMl) : "90");
  const [contents, setContents] = useState<BottleContents>(existing?.bottleContents ?? "breast_milk");
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState<string | null>(null);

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
    const amount = Number(ml);
    if (kind === "bottle" && (!Number.isFinite(amount) || amount < 1 || amount > 500)) {
      setError(t("invalidMl"));
      return;
    }
    const id = existing?.id ?? createId();
    try {
      const feed =
        kind === "bottle"
          ? buildBottleFeed({
              id,
              householdId,
              babyId,
              nowIso,
              atIso,
              ml: amount,
              contents,
              note: note.trim() || null,
              createdAt: existing?.createdAt,
            })
          : buildPastBreastFeed({
              id,
              householdId,
              babyId,
              nowIso,
              startIso: atIso,
              leftMinutes: Number(leftMin || 0),
              rightMinutes: Number(rightMin || 0),
              firstSide,
              note: note.trim() || null,
              createdAt: existing?.createdAt,
            });
      await onSave(feed);
      router.back();
    } catch {
      setError(kind === "bottle" ? t("invalidMl") : t("invalidDuration"));
    }
  };

  const remove = async () => {
    if (!existing || !onDelete) return;
    const ok = await confirmAction(t("deleteFeedTitle"), t("deleteFeedBody"), t("delete"), t("cancel"));
    if (!ok) return;
    await onDelete(existing.id);
    router.back();
  };

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Choice
        value={kind}
        onChange={(value) => setKind(value as FeedKind)}
        options={[
          { value: "breast", label: t("breast") },
          { value: "bottle", label: t("bottle") },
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
      {kind === "breast" ? (
        <>
          <View style={styles.block}>
            <FieldLabel>{t("firstSide")}</FieldLabel>
            <Choice
              value={firstSide}
              onChange={(value) => setFirstSide(value as Side)}
              options={[
                { value: "left", label: t("left") },
                { value: "right", label: t("right") },
              ]}
            />
          </View>
          <View style={styles.block}>
            <FieldLabel>{t("leftMin")}</FieldLabel>
            <TextField label={t("leftMin")} value={leftMin} onChangeText={setLeftMin} keyboard="number-pad" />
          </View>
          <View style={styles.block}>
            <FieldLabel>{t("rightMin")}</FieldLabel>
            <TextField label={t("rightMin")} value={rightMin} onChangeText={setRightMin} keyboard="number-pad" />
          </View>
        </>
      ) : (
        <>
          <View style={styles.block}>
            <FieldLabel>{t("bottleAmount")}</FieldLabel>
            <TextField label={t("bottleAmount")} value={ml} onChangeText={setMl} keyboard="number-pad" />
          </View>
          <Choice
            value={contents}
            onChange={(value) => setContents(value as BottleContents)}
            options={[
              { value: "breast_milk", label: t("breastMilk") },
              { value: "formula", label: t("formula") },
            ]}
          />
        </>
      )}
      <View style={styles.block}>
        <FieldLabel>
          {t("note")} ({t("optional")})
        </FieldLabel>
        <TextField label={t("note")} value={note} onChangeText={setNote} />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} onPress={() => void save()} background={colors.primaryStrong} color={colors.onAccent} />
      {existing && onDelete ? (
        <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.delete}>
          <Text style={{ color: colors.danger, fontWeight: "700" }}>{t("delete")}</Text>
        </Pressable>
      ) : null}
      <Disclaimer text={t("disclaimerShort")} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 48 },
  block: { gap: 6 },
  delete: { minHeight: 44, alignItems: "center", justifyContent: "center" },
});
