import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { buildBottleFeed, buildPastBreastFeed, sideTotalsMs } from "@/domain/feeds";
import { useNow } from "@/ui/useNow";
import { formatTimer } from "@/i18n/format";
import type { BottleContents, Feed, FeedKind, Side } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TrashIcon } from "@/ui/icons";
import { TimeField } from "@/ui/timePicker";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, confirmAction, Disclaimer, FieldLabel, Text, TextField } from "@/ui/ui";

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
  const recordedEnd =
    existing?.kind === "bottle" && existing.endedAt && existing.endedAt !== existing.startedAt
      ? isoToLocalParts(existing.endedAt)
      : null;
  const [endEdited, setEndEdited] = useState(Boolean(recordedEnd));
  const [endDate, setEndDate] = useState(recordedEnd?.date ?? todayDateKey());
  const [endTime, setEndTime] = useState(recordedEnd?.time ?? isoToLocalParts(new Date().toISOString()).time);
  const openBottleSession = existing?.kind === "bottle" && existing.endedAt == null;
  const now = useNow(openBottleSession);
  const [ml, setMl] = useState(existing?.bottleMl ? String(existing.bottleMl) : "90");
  const [contents, setContents] = useState<BottleContents>(existing?.bottleContents ?? "formula");
  const [note, setNote] = useState(existing?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const save = async (endOverride?: { date: string; time: string }) => {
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
    let endIso: string | null | undefined;
    if (kind === "bottle") {
      if (!existing && !endEdited && !endOverride) {
        setError(t("invalidDuration"));
        return;
      }
      if (endOverride || endEdited) {
        try {
          endIso = localDateTimeToIso(endOverride?.date ?? endDate, endOverride?.time ?? endTime);
        } catch {
          setError(t("invalidDate"));
          return;
        }
        if (Date.parse(endIso) < Date.parse(atIso) || Date.parse(endIso) > Date.now()) {
          setError(t("invalidDuration"));
          return;
        }
      } else if (existing?.endedAt && existing.endedAt === existing.startedAt) {
        endIso = atIso;
      } else {
        endIso = null;
      }
    }
    try {
      const feed =
        kind === "bottle"
          ? buildBottleFeed({
              id,
              householdId,
              babyId,
              nowIso,
              atIso,
              endIso,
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
      {kind === "bottle" ? (
        <>
          {openBottleSession ? (
            <Text style={{ color: colors.ink, fontSize: 32, fontWeight: "800", textAlign: "center" }}>
              {formatTimer(Math.max(0, now - Date.parse(existing?.startedAt ?? "")))}
            </Text>
          ) : null}
          <FieldLabel>{t("bottleStart")}</FieldLabel>
        </>
      ) : (
        <FieldLabel>{t("when")}</FieldLabel>
      )}
      <DateField
        label={kind === "bottle" ? t("bottleStart") : t("feedDate")}
        value={date}
        onChange={setDate}
        locale={locale}
        previousLabel={t("dayBefore")}
        nextLabel={t("dayAfter")}
      />
      <TimeField label={kind === "bottle" ? t("bottleStart") : t("when")} value={time} onChange={setTime} locale={locale} />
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
          {endEdited ? (
            <>
              <FieldLabel>{t("bottleEnd")}</FieldLabel>
              <DateField
                label={t("bottleEnd")}
                value={endDate}
                onChange={(value) => {
                  setEndEdited(true);
                  setEndDate(value);
                }}
                locale={locale}
                previousLabel={t("dayBefore")}
                nextLabel={t("dayAfter")}
              />
              <TimeField
                label={t("bottleEnd")}
                value={endTime}
                onChange={(value) => {
                  setEndEdited(true);
                  setEndTime(value);
                }}
                locale={locale}
              />
            </>
          ) : (
            <>
              <Text style={{ color: colors.muted }}>{t("durationUnavailable")}</Text>
              <BigButton
                label={t("addEnd")}
                background={colors.card}
                color={colors.ink}
                onPress={() => {
                  const parts = isoToLocalParts(new Date().toISOString());
                  setEndDate(parts.date);
                  setEndTime(parts.time);
                  setEndEdited(true);
                }}
              />
            </>
          )}
          {openBottleSession ? (
            <BigButton
              label={t("stopBottle")}
              background={colors.bottle}
              color={colors.onAccent}
              onPress={() => {
                const parts = isoToLocalParts(new Date().toISOString());
                setEndDate(parts.date);
                setEndTime(parts.time);
                setEndEdited(true);
                void save(parts);
              }}
            />
          ) : null}
        </>
      )}
      <View style={styles.block}>
        <FieldLabel>
          {t("note")} ({t("optional")})
        </FieldLabel>
        <TextField label={t("note")} value={note} onChangeText={setNote} />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      <BigButton label={t("save")} onPress={() => void save()} background={colors.primary} color={colors.onPrimary} />
      {existing && onDelete ? (
        <Pressable accessibilityRole="button" onPress={() => void remove()} style={styles.delete}>
          <TrashIcon color={colors.danger} size={18} />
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
  delete: { minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
});
