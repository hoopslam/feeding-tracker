import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";

import { createId } from "@/data/id";
import { isoToLocalParts, localDateTimeToIso, todayDateKey } from "@/domain/dates";
import { buildBottleFeed, buildPastBreastFeed, sideTotalsMs } from "@/domain/feeds";
import { useNow } from "@/ui/useNow";
import { formatTimer } from "@/i18n/format";
import type { BottleContents, Feed, FeedKind, Side } from "@/domain/types";
import { translate, type Locale } from "@/i18n";
import { DateField } from "@/ui/datePicker";
import { TimeField } from "@/ui/timePicker";
import { useColors } from "@/ui/theme";
import { BigButton, Choice, FieldLabel, Text, TextField } from "@/ui/ui";

export function FeedEditor({
  locale,
  householdId,
  babyId,
  existing,
  onSave,
  canResume = false,
  onPrepareResume,
  onDelete,
}: {
  locale: Locale;
  householdId: string;
  babyId: string;
  existing?: Feed | null;
  onSave: (feed: Feed) => Promise<void>;
  canResume?: boolean;
  onPrepareResume?: () => Promise<boolean>;
  onDelete?: () => void;
}) {
  const colors = useColors();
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
  const [ongoing, setOngoing] = useState(false);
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
    if (ongoing && existing) {
      const segments = existing.segments.map((segment) => ({ ...segment }));
      if (segments.length > 0) {
        const last = segments[segments.length - 1];
        if (last) segments[segments.length - 1] = { ...last, endedAt: null };
      }
      await onSave({
        ...existing,
        kind,
        startedAt: atIso,
        endedAt: null,
        segments: kind === "breast" ? segments : existing.segments,
        bottleMl: kind === "bottle" ? amount : null,
        bottleContents: kind === "bottle" ? contents : null,
        note: note.trim() || null,
        updatedAt: nowIso,
      });
      return;
    }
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
    } catch {
      setError(kind === "bottle" ? t("invalidMl") : t("invalidDuration"));
    }
  };

  const skipSave = useRef(true);
  useEffect(() => {
    if (skipSave.current) {
      skipSave.current = false;
      return;
    }
    const handle = setTimeout(() => void save(), 400);
    return () => clearTimeout(handle);
  }, [kind, date, time, firstSide, leftMin, rightMin, endDate, endTime, endEdited, ml, contents, note, ongoing]);

  const toggleOngoing = async () => {
    if (!ongoing && onPrepareResume && !(await onPrepareResume())) return;
    if (ongoing) {
      const parts = isoToLocalParts(new Date().toISOString());
      setEndDate(parts.date);
      setEndTime(parts.time);
      setEndEdited(true);
    }
    setOngoing(!ongoing);
  };

  const continueButton = canResume ? (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ongoing }}
      onPress={() => void toggleOngoing()}
      style={[styles.ongoing, { borderColor: colors.line, backgroundColor: ongoing ? colors.feed : colors.card }]}
    >
      <Text style={{ color: ongoing ? colors.onAccent : colors.ink, fontWeight: "800", fontSize: 14 }}>{t("ongoing")}</Text>
    </Pressable>
  ) : null;

  return (
    <View style={styles.content}>
      <Choice
        dense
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
        </>
      ) : null}
      <DateField
        label={kind === "bottle" ? t("bottleStart") : t("feedDate")}
        value={date}
        onChange={setDate}
        locale={locale}
        previousLabel={t("dayBefore")}
        nextLabel={t("dayAfter")}
        dense
      />
      <TimeField
        label={kind === "bottle" ? t("bottleStart") : t("when")}
        showLabel={kind !== "bottle"}
        value={time}
        onChange={setTime}
        locale={locale}
        dense
      />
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
            <TextField label={t("leftMin")} value={leftMin} onChangeText={setLeftMin} keyboard="number-pad" dense />
          </View>
          <View style={styles.block}>
            <FieldLabel>{t("rightMin")}</FieldLabel>
            <TextField label={t("rightMin")} value={rightMin} onChangeText={setRightMin} keyboard="number-pad" dense />
          </View>
          {canResume ? (
            <View style={styles.endRow}>
              <FieldLabel>{t("bottleEnd")}</FieldLabel>
              {continueButton}
            </View>
          ) : null}
        </>
      ) : (
        <>
          <View style={styles.block}>
            <FieldLabel>{t("bottleAmount")}</FieldLabel>
            <TextField label={t("bottleAmount")} value={ml} onChangeText={setMl} keyboard="number-pad" dense />
          </View>
          <Choice
            dense
            value={contents}
            onChange={(value) => setContents(value as BottleContents)}
            options={[
              { value: "breast_milk", label: t("breastMilk") },
              { value: "formula", label: t("formula") },
            ]}
          />
          <View style={styles.endRow}>
            <FieldLabel>{t("bottleEnd")}</FieldLabel>
            {continueButton}
          </View>
          {!ongoing && endEdited ? (
            <>
              <DateField
                label={t("bottleEnd")}
                showLabel={false}
                value={endDate}
                onChange={(value) => {
                  setEndEdited(true);
                  setEndDate(value);
                }}
                locale={locale}
                previousLabel={t("dayBefore")}
                nextLabel={t("dayAfter")}
                dense
              />
              <TimeField
                label={t("bottleEnd")}
                showLabel={false}
                value={endTime}
                onChange={(value) => {
                  setEndEdited(true);
                  setEndTime(value);
                }}
                locale={locale}
                dense
              />
            </>
          ) : !ongoing ? (
            <>
              <Text style={{ color: colors.muted, fontSize: 14 }}>{t("durationUnavailable")}</Text>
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
          ) : null}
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
        <TextField label={t("note")} value={note} onChangeText={setNote} dense />
      </View>
      {error ? <Text style={{ color: colors.danger }}>{error}</Text> : null}
      {onDelete ? (
        <Pressable accessibilityRole="button" accessibilityLabel={t("delete")} onPress={onDelete} style={[styles.delete, { backgroundColor: colors.trash }]}>
          <Text style={{ color: colors.onFill, fontWeight: "800" }}>{t("delete")}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { flex: 1, paddingHorizontal: 12, paddingTop: 8, gap: 6 },
  block: { gap: 4 },
  endRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 32 },
  ongoing: { minHeight: 32, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  delete: { marginTop: "auto", minHeight: 48, alignItems: "center", justifyContent: "center", marginHorizontal: -12 },
});
