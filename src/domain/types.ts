export type Sex = "male" | "female";
export type Side = "left" | "right";
export type FeedKind = "breast" | "bottle";
export type BottleContents = "breast_milk" | "formula";
export type WeightUnit = "g" | "kg";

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
