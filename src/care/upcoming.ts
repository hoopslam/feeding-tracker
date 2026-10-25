import { doseDueOn, doseTitle, doseWindowEnd, VACCINE_SCHEDULE } from "@/care/schedule";
import type { Todo, VaccineRecord } from "@/domain/types";
import type { Locale } from "@/i18n";

export type UpcomingEntry = {
  id: string;
  kind: "vaccine" | "todo";
  title: string;
  dueOn: string | null;
  pastWindow: boolean;
};

export function upcomingCare(input: {
  birthDate: string;
  today: string;
  locale: Locale;
  vaccines: readonly VaccineRecord[];
  todos: readonly Todo[];
  upcomingLimit?: number;
}): { dated: UpcomingEntry[]; undated: UpcomingEntry[] } {
  const doneCodes = new Set(
    input.vaccines.filter((row) => row.deletedAt == null && row.doneOn).map((row) => row.code),
  );
  const dated: UpcomingEntry[] = [];
  for (const item of VACCINE_SCHEDULE) {
    if (doneCodes.has(item.code)) continue;
    const dueOn = doseDueOn(input.birthDate, item);
    dated.push({
      id: item.code,
      kind: "vaccine",
      title: doseTitle(item, input.locale),
      dueOn,
      pastWindow: input.today > doseWindowEnd(input.birthDate, item),
    });
  }
  const undated: UpcomingEntry[] = [];
  for (const todo of input.todos) {
    if (todo.deletedAt != null || todo.doneOn) continue;
    const entry: UpcomingEntry = {
      id: todo.id,
      kind: "todo",
      title: todo.title,
      dueOn: todo.dueOn,
      pastWindow: todo.dueOn != null && input.today > todo.dueOn,
    };
    if (todo.dueOn) dated.push(entry);
    else undated.push(entry);
  }
  dated.sort((left, right) => (left.dueOn ?? "").localeCompare(right.dueOn ?? ""));
  const limit = input.upcomingLimit ?? 6;
  const past = dated.filter((item) => item.pastWindow);
  const soon = dated.filter((item) => !item.pastWindow).slice(0, limit);
  return { dated: [...past, ...soon], undated };
}
