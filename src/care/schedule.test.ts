import { describe, expect, it } from "vitest";

import { doseDueOn, doseWindowEnd, vaccineByCode, vaccineRecordId } from "@/care/schedule";
import { reminderInstant } from "@/care/reminders";
import { upcomingCare } from "@/care/upcoming";
import type { Todo, VaccineRecord } from "@/domain/types";

const birth = "2026-08-26";

describe("KDCA due dates", () => {
  it("dates doses from the birth date", () => {
    const hepb1 = vaccineByCode("hepb-1");
    const bcg = vaccineByCode("bcg-1");
    const dtap1 = vaccineByCode("dtap-1");
    const flu2 = vaccineByCode("flu-2");
    const dtap4 = vaccineByCode("dtap-4");
    const ipv3 = vaccineByCode("ipv-3");
    if (!hepb1 || !bcg || !dtap1 || !flu2 || !dtap4 || !ipv3) throw new Error("missing dose");
    expect(doseDueOn(birth, hepb1)).toBe("2026-08-26");
    expect(doseWindowEnd(birth, bcg)).toBe("2026-09-23");
    expect(doseDueOn(birth, dtap1)).toBe("2026-10-26");
    expect(doseDueOn(birth, flu2)).toBe("2027-03-26");
    expect(doseDueOn(birth, dtap4)).toBe("2027-11-26");
    expect(doseWindowEnd(birth, dtap4)).toBe("2028-02-26");
    expect(doseWindowEnd(birth, ipv3)).toBe("2028-02-26");
  });

  it("uses one id per baby and dose", () => {
    const id = vaccineRecordId("baby", "hepb-1");
    expect(id).toBe(vaccineRecordId("baby", "hepb-1"));
    expect(id).not.toBe(vaccineRecordId("baby", "hepb-2"));
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-a[0-9a-f]{3}-[0-9a-f]{12}$/);
  });
});

describe("upcomingCare", () => {
  it("sorts by due date and keeps undated to-dos separate", () => {
    const vaccines: VaccineRecord[] = [
      record("hepb-1", "2026-08-26"),
    ];
    const todos: Todo[] = [
      todo("buy", "buy diapers", "2026-10-24", null),
      todo("later", "book checkup", "2026-11-02", null),
      todo("open", "pack the bag", null, null),
      todo("finished", "done task", "2026-10-01", "2026-10-02"),
    ];
    const result = upcomingCare({
      birthDate: birth,
      today: "2026-10-25",
      locale: "en",
      vaccines,
      todos,
      upcomingLimit: 2,
    });
    expect(result.dated.some((item) => item.id === "hepb-1")).toBe(false);
    expect(result.dated[0]).toMatchObject({ id: "bcg-1", pastWindow: true });
    expect(result.dated.filter((item) => !item.pastWindow).map((item) => item.id)).toEqual([
      "dtap-1",
      "ipv-1",
    ]);
    expect(result.dated.some((item) => item.id === "buy")).toBe(true);
    expect(result.undated.map((item) => item.id)).toEqual(["open"]);
  });
});

describe("reminderInstant", () => {
  it("is 9:00 the day before, and skips a time that already passed", () => {
    const early = reminderInstant("2026-10-26", new Date(2026, 9, 25, 8, 0, 0));
    expect(early?.getDate()).toBe(25);
    expect(early?.getHours()).toBe(9);
    expect(reminderInstant("2026-10-26", new Date(2026, 9, 25, 10, 0, 0))).toBeNull();
  });
});

function record(code: string, doneOn: string): VaccineRecord {
  return {
    id: code,
    householdId: "hh",
    babyId: "baby",
    code,
    doneOn,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    deletedAt: null,
  };
}

function todo(id: string, title: string, dueOn: string | null, doneOn: string | null): Todo {
  return {
    id,
    householdId: "hh",
    babyId: "baby",
    title,
    dueOn,
    doneOn,
    createdAt: "2026-10-01T00:00:00.000Z",
    updatedAt: "2026-10-01T00:00:00.000Z",
    deletedAt: null,
  };
}
