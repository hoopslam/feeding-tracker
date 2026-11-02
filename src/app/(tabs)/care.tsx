import { useMemo, useState } from "react";
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import {
  doseDueOn,
  doseNote,
  doseTitle,
  doseWindowEnd,
  KDCA_SCHEDULE_URL,
  vaccineRecordId,
  VACCINE_SCHEDULE,
  type VaccineDose,
  type VaccineGroup,
} from "@/care/schedule";
import { upcomingCare } from "@/care/upcoming";
import { createId } from "@/data/id";
import { isIsoDate, todayDateKey } from "@/domain/dates";
import type { Todo, VaccineRecord } from "@/domain/types";
import { translate } from "@/i18n";
import { formatDay } from "@/i18n/format";
import { useApp } from "@/state/AppState";
import { DateField } from "@/ui/datePicker";
import { MonthCalendar } from "@/ui/MonthCalendar";
import { useColors } from "@/ui/theme";
import { Card, Disclaimer, FieldLabel, Muted, Screen, TextField, Title } from "@/ui/ui";

const GROUP_KEY: Record<VaccineGroup, Parameters<typeof translate>[1]> = {
  birth: "groupBirth",
  "4w": "group4w",
  "1": "group1",
  "2": "group2",
  "4": "group4",
  "6": "group6",
  "6b": "group6b",
  "12": "group12",
  "13": "group13",
  "15": "group15",
  "18": "group18",
  "24": "group24",
};

export default function CareScreen() {
  const app = useApp();
  const colors = useColors();
  const baby = app.baby;
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const today = todayDateKey();
  const [month, setMonth] = useState(today.slice(0, 7));
  const [title, setTitle] = useState("");
  const [dueOn, setDueOn] = useState<string | null>(null);
  const [editingDose, setEditingDose] = useState<string | null>(null);

  const upcoming = useMemo(() => {
    if (!baby) return { dated: [], undated: [] };
    return upcomingCare({
      birthDate: baby.birthDate,
      today,
      locale: app.locale,
      vaccines: app.vaccines,
      todos: app.todos,
    });
  }, [app.locale, app.todos, app.vaccines, baby, today]);

  if (!baby) return null;

  const doneCodes = new Set(app.vaccines.map((row) => row.code));
  const marks = [
    ...VACCINE_SCHEDULE.filter((item) => !doneCodes.has(item.code)).map((item) => ({
      date: doseDueOn(baby.birthDate, item),
      past: today > doseWindowEnd(baby.birthDate, item),
    })),
    ...app.todos
      .filter((todo) => !todo.doneOn && todo.dueOn)
      .map((todo) => ({ date: todo.dueOn as string, past: today > (todo.dueOn as string) })),
  ];

  const saveTodo = async () => {
    const nextTitle = title.trim();
    if (!nextTitle) return;
    const now = new Date().toISOString();
    const row: Todo = {
      id: createId(),
      householdId: app.householdId,
      babyId: baby.id,
      title: nextTitle,
      dueOn: dueOn && isIsoDate(dueOn) ? dueOn : null,
      doneOn: null,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await app.persistTodo(row);
    setTitle("");
    setDueOn(null);
  };

  const toggleDose = async (item: VaccineDose) => {
    const existing = app.vaccines.find((row) => row.code === item.code);
    if (existing) {
      await app.removeVaccine(existing.id);
      setEditingDose(null);
      return;
    }
    const now = new Date().toISOString();
    const row: VaccineRecord = {
      id: vaccineRecordId(baby.id, item.code),
      householdId: app.householdId,
      babyId: baby.id,
      code: item.code,
      doneOn: today,
      createdAt: now,
      updatedAt: now,
      deletedAt: null,
    };
    await app.persistVaccine(row);
  };

  const groups = VACCINE_SCHEDULE.reduce<{ group: VaccineGroup; items: VaccineDose[] }[]>((list, item) => {
    const last = list[list.length - 1];
    if (!last || last.group !== item.group) list.push({ group: item.group, items: [item] });
    else last.items.push(item);
    return list;
  }, []);

  return (
    <Screen padBottom={false}>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.content}>
        <Title>{t("careTitle")}</Title>
        <Card>
          <Text style={[styles.section, { color: colors.ink }]}>{t("careUpcoming")}</Text>
          {upcoming.dated.length === 0 ? <Muted>{t("careNoneUpcoming")}</Muted> : null}
          {upcoming.dated.map((item) => {
            const onPastel = !item.pastWindow;
            return (
            <View
              key={`${item.kind}-${item.id}`}
              style={[
                styles.row,
                {
                  backgroundColor: item.pastWindow ? colors.dangerSoft : colors.primary,
                  borderColor: colors.line,
                  borderWidth: 1,
                },
              ]}
            >
              <View style={styles.grow}>
                <Text style={{ color: onPastel ? colors.onAccent : colors.ink, fontWeight: "700" }}>{item.title}</Text>
                {item.dueOn ? (
                  <Text style={{ color: onPastel ? colors.onAccent : colors.muted }}>{formatDay(item.dueOn, app.locale)}</Text>
                ) : null}
                {item.pastWindow ? <Text style={{ color: colors.muted }}>{t("carePastWindow")}</Text> : null}
              </View>
            </View>
            );
          })}
          {upcoming.undated.length > 0 ? <Muted>{t("careNoDate")}</Muted> : null}
          {upcoming.undated.map((item) => (
            <Text key={item.id} style={{ color: colors.ink }}>
              {item.title}
            </Text>
          ))}
        </Card>

        <Card>
          <MonthCalendar
            month={month}
            onMonth={setMonth}
            marks={marks}
            previousLabel={t("calendarPrevious")}
            nextLabel={t("calendarNext")}
          />
        </Card>

        <Card>
          <Text style={[styles.section, { color: colors.ink }]}>{t("careAdd")}</Text>
          <TextField
            label={t("careTodos")}
            value={title}
            onChangeText={setTitle}
            placeholder={t("careTodoPlaceholder")}
          />
          {dueOn ? (
            <>
              <DateField
                label={t("careDueOptional")}
                value={dueOn}
                locale={app.locale}
                allowFuture
                previousLabel={t("dayBefore")}
                nextLabel={t("dayAfter")}
                onChange={setDueOn}
              />
              <Pressable accessibilityRole="button" onPress={() => setDueOn(null)}>
                <Text style={{ color: colors.primary, fontWeight: "700" }}>{t("careClearDate")}</Text>
              </Pressable>
            </>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setDueOn(today)}>
              <Text style={{ color: colors.primary, fontWeight: "700" }}>{t("careDueOptional")}</Text>
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            onPress={() => void saveTodo()}
            style={[styles.save, { backgroundColor: colors.primary }]}
          >
            <Text style={{ color: colors.onAccent, fontWeight: "800" }}>{t("save")}</Text>
          </Pressable>
        </Card>

        <Card>
          <Text style={[styles.section, { color: colors.ink }]}>{t("careTodos")}</Text>
          {app.todos.length === 0 ? <Muted>{t("careNoneUpcoming")}</Muted> : null}
          {app.todos.map((todo) => (
            <View key={todo.id} style={styles.row}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ checked: Boolean(todo.doneOn) }}
                onPress={() => {
                  const now = new Date().toISOString();
                  void app.persistTodo({
                    ...todo,
                    doneOn: todo.doneOn ? null : today,
                    updatedAt: now,
                  });
                }}
                style={styles.grow}
              >
                <Text style={{ color: colors.ink, fontWeight: "700", textDecorationLine: todo.doneOn ? "line-through" : "none" }}>
                  {todo.title}
                </Text>
                <Muted>{todo.dueOn ? formatDay(todo.dueOn, app.locale) : t("careNoDate")}</Muted>
              </Pressable>
              <Pressable accessibilityRole="button" accessibilityLabel={t("careDelete")} onPress={() => void app.removeTodo(todo.id)}>
                <Text style={{ color: colors.danger, fontWeight: "700" }}>{t("careDelete")}</Text>
              </Pressable>
            </View>
          ))}
        </Card>

        <Text style={[styles.section, { color: colors.ink }]}>{t("careVaccines")}</Text>
        {groups.map((group) => (
          <Card key={group.group}>
            <FieldLabel>{t(GROUP_KEY[group.group])}</FieldLabel>
            {group.items.map((item) => {
              const record = app.vaccines.find((row) => row.code === item.code) ?? null;
              const dueOn = doseDueOn(baby.birthDate, item);
              const past = !record && today > doseWindowEnd(baby.birthDate, item);
              const note = doseNote(item, app.locale);
              return (
                <View
                  key={item.code}
                  style={[
                    styles.dose,
                    {
                      backgroundColor: past ? colors.dangerSoft : "transparent",
                      borderColor: colors.line,
                      borderWidth: past ? 1 : 0,
                    },
                  ]}
                >
                  <Pressable
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: Boolean(record) }}
                    onPress={() => void toggleDose(item)}
                  >
                    <Text style={{ color: colors.ink, fontWeight: "700" }}>
                      {record ? "✓ " : "○ "}
                      {doseTitle(item, app.locale)}
                    </Text>
                    <Muted>
                      {formatDay(dueOn, app.locale)}
                      {record ? ` · ${t("careDone")} ${formatDay(record.doneOn, app.locale)}` : ""}
                    </Muted>
                    {past ? <Text style={{ color: colors.muted }}>{t("carePastWindow")}</Text> : null}
                    {note ? <Muted>{note}</Muted> : null}
                  </Pressable>
                  {record ? (
                    <Pressable accessibilityRole="button" onPress={() => setEditingDose(editingDose === item.code ? null : item.code)}>
                      <Text style={{ color: colors.primary, fontWeight: "700" }}>{t("edit")}</Text>
                    </Pressable>
                  ) : null}
                  {record && editingDose === item.code ? (
                    <DateField
                      label={t("careDone")}
                      value={record.doneOn}
                      locale={app.locale}
                      previousLabel={t("dayBefore")}
                      nextLabel={t("dayAfter")}
                      onChange={(value) =>
                        void app.persistVaccine({ ...record, doneOn: value, updatedAt: new Date().toISOString() })
                      }
                    />
                  ) : null}
                </View>
              );
            })}
          </Card>
        ))}

        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL(KDCA_SCHEDULE_URL)}>
          <Muted>{t("careSource")}</Muted>
          <Text style={{ color: colors.primary }}>{KDCA_SCHEDULE_URL}</Text>
        </Pressable>
        <Disclaimer text={t("careDisclaimer")} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 14, paddingBottom: 8 },
  section: { fontSize: 18, fontWeight: "800" },
  row: { borderRadius: 12, padding: 10, flexDirection: "row", gap: 8, alignItems: "center" },
  grow: { flex: 1, gap: 2 },
  save: { minHeight: 48, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  dose: { gap: 4, borderRadius: 12, paddingVertical: 6, paddingHorizontal: 4 },
});
