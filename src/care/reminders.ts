import { doseDueOn, doseTitle, VACCINE_SCHEDULE } from "@/care/schedule";
import { isIsoDate, localNoonFromDateKey } from "@/domain/dates";
import type { Todo, VaccineRecord } from "@/domain/types";
import type { Locale } from "@/i18n";

export type ReminderPlan = {
  id: string;
  title: string;
  dueOn: string;
  at: Date;
};

/** 09:00 local time on the day before `dueOn`. Null once that moment has passed. */
export function reminderInstant(dueOn: string, now: Date): Date | null {
  if (!isIsoDate(dueOn)) return null;
  const due = localNoonFromDateKey(dueOn);
  const when = new Date(due.getFullYear(), due.getMonth(), due.getDate() - 1, 9, 0, 0, 0);
  if (when.getTime() <= now.getTime()) return null;
  return when;
}

export function reminderPlans(input: {
  birthDate: string;
  locale: Locale;
  vaccines: readonly VaccineRecord[];
  todos: readonly Todo[];
  now: Date;
}): ReminderPlan[] {
  const doneCodes = new Set(
    input.vaccines.filter((row) => row.deletedAt == null && row.doneOn).map((row) => row.code),
  );
  const plans: ReminderPlan[] = [];
  for (const item of VACCINE_SCHEDULE) {
    if (doneCodes.has(item.code)) continue;
    const dueOn = doseDueOn(input.birthDate, item);
    const at = reminderInstant(dueOn, input.now);
    if (!at) continue;
    plans.push({ id: `vaccine:${item.code}`, title: doseTitle(item, input.locale), dueOn, at });
  }
  for (const todo of input.todos) {
    if (todo.deletedAt != null || todo.doneOn || !todo.dueOn) continue;
    const at = reminderInstant(todo.dueOn, input.now);
    if (!at) continue;
    plans.push({ id: `todo:${todo.id}`, title: todo.title, dueOn: todo.dueOn, at });
  }
  return plans;
}
