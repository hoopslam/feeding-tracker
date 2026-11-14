import { describe, expect, it } from "vitest";

import { doseDueOn, doseWindowEnd, vaccineByCode, vaccineRecordId } from "@/care/schedule";
import { reminderInstant } from "@/care/reminders";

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

describe("reminderInstant", () => {
  it("is 9:00 the day before, and skips a time that already passed", () => {
    const early = reminderInstant("2026-10-26", new Date(2026, 9, 25, 8, 0, 0));
    expect(early?.getDate()).toBe(25);
    expect(early?.getHours()).toBe(9);
    expect(reminderInstant("2026-10-26", new Date(2026, 9, 25, 10, 0, 0))).toBeNull();
  });
});
