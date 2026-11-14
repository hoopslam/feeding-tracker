export type Sex = "male" | "female";
export type Side = "left" | "right";
export type FeedKind = "breast" | "bottle";
export type BottleContents = "breast_milk" | "formula";
export type WeightUnit = "kg" | "lbs";
export type DiaperKind = "pee" | "poop" | "both";
export type PoopColor = "yellow" | "green" | "brown" | "black" | "red" | "white";

/** One latch within a breastfeed. An open segment has `endedAt === null`. */
export type Segment = {
  side: Side;
  startedAt: string;
  endedAt: string | null;
};

export type Baby = {
  id: string;
  householdId: string;
  name: string;
  sex: Sex;
  /** Calendar date `YYYY-MM-DD`. Age and the growth curve use this date, not a clock time. */
  birthDate: string;
  /**
   * Local `HH:mm` from older builds, or null.
   * The field is no longer edited. Saves keep whatever is already stored.
   */
  birthTime: string | null;
  birthWeightG: number;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  /** Supabase user id, set once the row has been uploaded. */
  createdBy?: string | null;
};

export type Feed = {
  id: string;
  householdId: string;
  babyId: string;
  kind: FeedKind;
  startedAt: string;
  /** Null while a breastfeed is still open (running or paused). */
  endedAt: string | null;
  segments: Segment[];
  bottleMl: number | null;
  bottleContents: BottleContents | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  /** Supabase user id, set once the row has been uploaded. */
  createdBy?: string | null;
};

export type Diaper = {
  id: string;
  householdId: string;
  babyId: string;
  kind: DiaperKind;
  /** When the diaper was changed. */
  at: string;
  /** Only for poop or both. Pee rows keep this null. */
  poopColor: PoopColor | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy?: string | null;
};

export type VaccineRecord = {
  id: string;
  householdId: string;
  babyId: string;
  /** Stable code from the KDCA schedule, such as `hepb-1`. */
  code: string;
  doneOn: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy?: string | null;
};

export type Todo = {
  id: string;
  householdId: string;
  babyId: string;
  title: string;
  dueOn: string | null;
  doneOn: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy?: string | null;
};

export type Sleep = {
  id: string;
  householdId: string;
  babyId: string;
  startedAt: string;
  /** Null while the timer is still running. */
  endedAt: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy?: string | null;
};

export type HeightEntry = {
  id: string;
  householdId: string;
  babyId: string;
  /** Calendar date `YYYY-MM-DD`. */
  measuredOn: string;
  /** Centimeters. */
  heightCm: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  createdBy?: string | null;
};

export type WeightEntry = {
  id: string;
  householdId: string;
  babyId: string;
  measuredOn: string;
  weightG: number;
  note: string | null;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
  /** Supabase user id, set once the row has been uploaded. */
  createdBy?: string | null;
};
