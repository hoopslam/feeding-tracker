import { isIsoDate, localNoonFromDateKey } from "@/domain/dates";
import type { Todo } from "@/domain/types";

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

export function reminderPlans(input: { todos: readonly Todo[]; now: Date }): ReminderPlan[] {
  const plans: ReminderPlan[] = [];
  for (const todo of input.todos) {
    if (todo.deletedAt != null || todo.doneOn || !todo.dueOn) continue;
    const at = reminderInstant(todo.dueOn, input.now);
    if (!at) continue;
    plans.push({ id: `todo:${todo.id}`, title: todo.title, dueOn: todo.dueOn, at });
  }
  return plans;
}
