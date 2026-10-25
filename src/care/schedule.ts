import { addDays, addMonths } from "@/domain/dates";
import type { Locale } from "@/i18n";

export type VaccineGroup =
  | "birth"
  | "4w"
  | "1"
  | "2"
  | "4"
  | "6"
  | "6b"
  | "12"
  | "13"
  | "15"
  | "18"
  | "24";

export type VaccineDose = {
  code: string;
  group: VaccineGroup;
  nameKo: string;
  nameEn: string;
  doseKo: string;
  doseEn: string;
  dueMonths: number;
  dueExtraDays: number;
  windowEndMonths: number;
  windowEndExtraDays: number;
  noteKo: string;
  noteEn: string;
};

/**
 * KDCA 2025 standard ages for 0–24 months.
 * `due` is the start of the published window. `windowEnd` is the last day of that window.
 * A point age uses the same day for both.
 */
export const VACCINE_SCHEDULE: readonly VaccineDose[] = [
  dose("hepb-1", "birth", "B형간염", "Hepatitis B", "1차", "dose 1", 0, 0, 0, 0, "출생 시.", "At birth."),
  dose("bcg-1", "4w", "결핵 BCG", "BCG", "1회", "1 dose", 0, 0, 0, 28, "출생 후 4주 이내, 피내용.", "Within 4 weeks of birth, intradermal."),
  dose("hepb-2", "1", "B형간염", "Hepatitis B", "2차", "dose 2", 1, 0, 1, 0, "", ""),
  dose("dtap-1", "2", "DTaP", "DTaP", "1차", "dose 1", 2, 0, 2, 0, "디프테리아, 파상풍, 백일해.", "Diphtheria, tetanus, and pertussis."),
  dose("ipv-1", "2", "폴리오", "Polio", "1차", "dose 1", 2, 0, 2, 0, "", ""),
  dose("hib-1", "2", "Hib", "Hib", "1차", "dose 1", 2, 0, 2, 0, "b형 헤모필루스 인플루엔자.", "Haemophilus influenzae type b."),
  dose("pcv-1", "2", "폐렴구균", "Pneumococcal", "1차", "dose 1", 2, 0, 2, 0, "", ""),
  dose("rv-1", "2", "로타바이러스", "Rotavirus", "1차", "dose 1", 2, 0, 2, 0, "RV1 또는 RV5.", "RV1 or RV5."),
  dose("dtap-2", "4", "DTaP", "DTaP", "2차", "dose 2", 4, 0, 4, 0, "", ""),
  dose("ipv-2", "4", "폴리오", "Polio", "2차", "dose 2", 4, 0, 4, 0, "", ""),
  dose("hib-2", "4", "Hib", "Hib", "2차", "dose 2", 4, 0, 4, 0, "", ""),
  dose("pcv-2", "4", "폐렴구균", "Pneumococcal", "2차", "dose 2", 4, 0, 4, 0, "", ""),
  dose("rv-2", "4", "로타바이러스", "Rotavirus", "2차", "dose 2", 4, 0, 4, 0, "", ""),
  dose("hepb-3", "6", "B형간염", "Hepatitis B", "3차", "dose 3", 6, 0, 6, 0, "", ""),
  dose("dtap-3", "6", "DTaP", "DTaP", "3차", "dose 3", 6, 0, 6, 0, "", ""),
  dose("ipv-3", "6", "폴리오", "Polio", "3차", "dose 3", 6, 0, 18, 0, "3차는 생후 6–18개월.", "The third dose is given from 6 to 18 months."),
  dose("hib-3", "6", "Hib", "Hib", "3차", "dose 3", 6, 0, 6, 0, "", ""),
  dose("pcv-3", "6", "폐렴구균", "Pneumococcal", "3차", "dose 3", 6, 0, 6, 0, "", ""),
  dose(
    "rv-3",
    "6",
    "로타바이러스",
    "Rotavirus",
    "3차",
    "dose 3",
    6,
    0,
    6,
    0,
    "RV5만 3차입니다. RV1(2회)이면 이 줄은 넘기세요.",
    "RV5 only. Skip this row when the baby had RV1 (two doses).",
  ),
  dose(
    "flu-1",
    "6",
    "인플루엔자",
    "Influenza",
    "첫 절기 1차",
    "first season, dose 1",
    6,
    0,
    7,
    0,
    "생후 6개월부터 절기마다. 여기에는 첫 절기만 생일로 계산합니다.",
    "Each season from 6 months. Only the first season is dated from the birthday.",
  ),
  dose(
    "flu-2",
    "6b",
    "인플루엔자",
    "Influenza",
    "첫 절기 2차",
    "first season, dose 2",
    6,
    28,
    6,
    56,
    "첫 절기 2차는 1차 후 최소 4주.",
    "The first season's second dose is at least 4 weeks after the first.",
  ),
  dose("hib-4", "12", "Hib", "Hib", "4차", "dose 4", 12, 0, 15, 0, "생후 12–15개월.", "12–15 months."),
  dose("pcv-4", "12", "폐렴구균", "Pneumococcal", "4차", "dose 4", 12, 0, 15, 0, "생후 12–15개월.", "12–15 months."),
  dose("mmr-1", "12", "MMR", "MMR", "1차", "dose 1", 12, 0, 15, 0, "홍역, 유행성이하선염, 풍진. 12–15개월.", "Measles, mumps, and rubella. 12–15 months."),
  dose("var-1", "12", "수두", "Varicella", "1회", "1 dose", 12, 0, 15, 0, "12–15개월.", "12–15 months."),
  dose("hepa-1", "12", "A형간염", "Hepatitis A", "1차", "dose 1", 12, 0, 23, 0, "12–23개월.", "12–23 months."),
  dose(
    "je-1",
    "12",
    "일본뇌염",
    "Japanese encephalitis",
    "1차",
    "dose 1",
    12,
    0,
    23,
    0,
    "불활성화 또는 생백신. 12–23개월.",
    "Inactivated or live vaccine. 12–23 months.",
  ),
  dose(
    "je-2",
    "13",
    "일본뇌염",
    "Japanese encephalitis",
    "2차",
    "dose 2",
    13,
    0,
    24,
    0,
    "불활성화 백신은 1차 약 1개월 뒤. 생백신 2차는 1차 약 12개월 뒤라 아래 24개월 줄에 가깝습니다.",
    "Inactivated vaccine: about 1 month after the first. The live vaccine's second dose is about 12 months later, nearer the 24-month row.",
  ),
  dose("dtap-4", "15", "DTaP", "DTaP", "4차", "dose 4", 15, 0, 18, 0, "15–18개월.", "15–18 months."),
  dose(
    "hepa-2",
    "18",
    "A형간염",
    "Hepatitis A",
    "2차",
    "dose 2",
    18,
    0,
    24,
    0,
    "1차 후 최소 6개월. 제품에 따라 간격이 더 길 수 있습니다.",
    "At least 6 months after the first dose. Some products use a longer gap.",
  ),
  dose(
    "je-3",
    "24",
    "일본뇌염",
    "Japanese encephalitis",
    "추가",
    "booster",
    24,
    0,
    35,
    0,
    "불활성화 백신의 3차(2차 약 11개월 뒤). 생백신을 맞았다면 이 줄이 2차입니다.",
    "Inactivated third dose, about 11 months after the second. If the baby had the live vaccine, this row is the second dose.",
  ),
];

export const KDCA_SCHEDULE_URL = "https://nip.kdca.go.kr";

/** Same id on every phone for one baby and dose, so a shared checklist does not fork. */
export function vaccineRecordId(babyId: string, code: string): string {
  const hex = fnvHex(`${babyId}:${code}`);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function vaccineByCode(code: string): VaccineDose | undefined {
  return VACCINE_SCHEDULE.find((item) => item.code === code);
}

export function doseDueOn(birthDate: string, item: VaccineDose): string {
  return addDays(addMonths(birthDate, item.dueMonths), item.dueExtraDays);
}

export function doseWindowEnd(birthDate: string, item: VaccineDose): string {
  return addDays(addMonths(birthDate, item.windowEndMonths), item.windowEndExtraDays);
}

export function doseTitle(item: VaccineDose, locale: Locale): string {
  return locale === "ko" ? `${item.nameKo} ${item.doseKo}` : `${item.nameEn} ${item.doseEn}`;
}

export function doseNote(item: VaccineDose, locale: Locale): string {
  return locale === "ko" ? item.noteKo : item.noteEn;
}

function fnvHex(text: string): string {
  let hash = 0x811c9dc5;
  let out = "";
  let input = text;
  while (out.length < 32) {
    for (const char of input) {
      hash ^= char.charCodeAt(0);
      hash = Math.imul(hash, 0x01000193);
    }
    out += (hash >>> 0).toString(16).padStart(8, "0");
    input = `${text}:${out}`;
  }
  return out.slice(0, 32);
}

function dose(
  code: string,
  group: VaccineGroup,
  nameKo: string,
  nameEn: string,
  doseKo: string,
  doseEn: string,
  dueMonths: number,
  dueExtraDays: number,
  windowEndMonths: number,
  windowEndExtraDays: number,
  noteKo: string,
  noteEn: string,
): VaccineDose {
  return {
    code,
    group,
    nameKo,
    nameEn,
    doseKo,
    doseEn,
    dueMonths,
    dueExtraDays,
    windowEndMonths,
    windowEndExtraDays,
    noteKo,
    noteEn,
  };
}
