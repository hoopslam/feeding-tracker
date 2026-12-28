import type { NewRow } from "@/domain/feeds";
import {
  formatHeight,
  formatHeightInput,
  formatWeight,
  formatWeightInput,
  parseHeightToCm,
  parseWeightToGrams,
} from "@/domain/measure";
import type { HeightEntry, WeightEntry, WeightUnit } from "@/domain/types";
import type { MessageKey } from "@/i18n";
import type { Actions } from "@/state/actions";
import type { LogData, LogStore } from "@/state/log";

export type MeasureEntry = Pick<WeightEntry, "id" | "measuredOn" | "note" | "createdAt" | "updatedAt">;

/** What the shared weight and height screens need to know. Values are grams or centimeters. */
export type MeasureKind<Row extends MeasureEntry> = {
  path: string;
  title: MessageKey;
  add: MessageKey;
  invalid: MessageKey;
  unit: (unit: WeightUnit) => string;
  rows: (log: LogData) => readonly Row[];
  value: (row: Row) => number;
  parse: (text: string, unit: WeightUnit) => number | null;
  toInput: (value: number, unit: WeightUnit) => string;
  format: (value: number, unit: WeightUnit) => string;
  create: (seed: NewRow, measuredOn: string, value: number) => Row;
  withValue: (row: Row, value: number) => Row;
  save: (store: LogStore, row: Row) => Promise<void>;
  remove: (actions: Actions, row: Row) => Promise<boolean>;
};

const blank = (seed: NewRow, measuredOn: string) => ({
  id: seed.id,
  householdId: seed.householdId,
  babyId: seed.babyId,
  measuredOn,
  note: null,
  createdAt: seed.nowIso,
  updatedAt: seed.nowIso,
  deletedAt: null,
});

export const WEIGHT: MeasureKind<WeightEntry> = {
  path: "/measure/weight",
  title: "weight",
  add: "addWeight",
  invalid: "invalidWeight",
  unit: (unit) => (unit === "lbs" ? "lb" : "kg"),
  rows: (log) => log.weights,
  value: (row) => row.weightG,
  parse: parseWeightToGrams,
  toInput: formatWeightInput,
  format: formatWeight,
  create: (seed, measuredOn, weightG) => ({ ...blank(seed, measuredOn), weightG }),
  withValue: (row, weightG) => ({ ...row, weightG }),
  save: (store, row) => store.saveWeight(row),
  remove: (actions, row) => actions.removeWeight(row),
};

export const HEIGHT: MeasureKind<HeightEntry> = {
  path: "/measure/height",
  title: "height",
  add: "addHeight",
  invalid: "invalidHeight",
  unit: (unit) => (unit === "lbs" ? "in" : "cm"),
  rows: (log) => log.heights,
  value: (row) => row.heightCm,
  parse: parseHeightToCm,
  toInput: formatHeightInput,
  format: formatHeight,
  create: (seed, measuredOn, heightCm) => ({ ...blank(seed, measuredOn), heightCm }),
  withValue: (row, heightCm) => ({ ...row, heightCm }),
  save: (store, row) => store.saveHeight(row),
  remove: (actions, row) => actions.removeHeight(row),
};
