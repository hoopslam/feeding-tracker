/**
 * Published feeding amounts, transcribed so the screens can show them next
 * to a family's own numbers. The wording in the UI names the age the source
 * actually used. Nothing here decides that a feed was too much or too little.
 *
 * CDC, "How Much and How Often to Feed Infant Formula" (reviewed 21 Apr 2026):
 *   https://www.cdc.gov/infant-toddler-nutrition/formula-feeding/how-much-and-how-often.html
 *   - First days: 1 to 2 ounces every 2 to 3 hours if only formula.
 *   - Most formula-fed newborns feed 8 to 12 times in 24 hours.
 *   - First weeks and months: most formula-fed infants feed about every 3 to 4 hours.
 *   - 6 to 12 months: formula or solid foods about 5 to 6 times in 24 hours.
 *
 * CDC, "Newborn Breastfeeding Basics":
 *   https://www.cdc.gov/infant-toddler-nutrition/breastfeeding/newborn-basics.html
 *   - Breastfeeding often means 8–12 times per day.
 *
 * AAP HealthyChildren, "Amount and Schedule of Baby Formula Feedings":
 *   https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/amount-and-schedule-of-formula-feedings.aspx
 *   - First week: about 1 to 2 ounces (30 to 60 ml) per feed.
 *   - By the end of the first month: at least 3 to 4 ounces (90 to 120 ml) per feed,
 *     about every 3 to 4 hours.
 *   - By 6 months: 6 to 8 ounces (180–240 ml) at each of 4 or 5 feedings.
 *   - About 2½ ounces (75 ml) of formula a day for every pound (453 g) of body weight.
 *   - Usually no more than about 32 ounces (960 ml) of formula in 24 hours.
 *   The page's own ounce-to-ml pairs use 30 ml per ounce (6 oz = 180 ml, 32 oz = 960 ml).
 *
 * AAP Bright Futures parent handout, 2-month visit:
 *   https://www.aap.org/en/practice-management/bright-futures/bright-futures-family-centered-care/well-child-visits-parent-and-patient-education/bright-futures-information-for-parents-2-month-visit/
 *   - "Expect to breastfeed 8 to 12 times in 24 hours."
 *
 * AAP Bright Futures parent handout, 4-month visit:
 *   https://www.aap.org/en/practice-management/bright-futures/bright-futures-family-centered-care/well-child-visits-parent-and-patient-education/bright-futures-information-for-parents-4-month-visit/
 *   - Formula: "Expect him to eat about 30 to 32 oz daily."
 *   - Feeding on demand; no feeds-per-day count.
 *
 * AAP HealthyChildren, "How to Tell if Your Breastfed Baby is Getting Enough Milk":
 *   https://www.healthychildren.org/English/ages-stages/baby/breastfeeding/Pages/How-to-Tell-if-Baby-is-Getting-Enough-Milk.aspx
 *   - Nurse at least 8 to 12 times every 24 hours.
 *   - Lose no more than 8%–10% of birth weight in the first few days.
 */

/** AAP: 75 ml per 453 g. The 453 g figure is the one the AAP page states. */
export const AAP_ML_PER_POUND = 75;
export const AAP_GRAMS_PER_POUND = 453;
/** AAP: usually no more than about 32 ounces, and the page equates that to 960 ml. */
export const AAP_FORMULA_CAP_ML = 960;

export type FeedNote = "early" | "onDemand" | "sixToTwelve";
export type FormulaFeedEra = "firstWeek" | "endOfFirstMonth" | "sixMonths";

export type FeedContext = {
  ageDays: number;
  /** 8–12, the CDC newborn and AAP 2-month figure. Null once that handout no longer states a count. */
  feedsPerDay: { min: number; max: number } | null;
  feedsNote: FeedNote;
  /**
   * Per-feed formula amount. `endOfFirstMonth` is the latest AAP per-feed
   * figure before 6 months; the UI must say so instead of calling it this age.
   */
  formulaPerFeed: { min: number; max: number; era: FormulaFeedEra } | null;
  /** AAP weight-based daily formula amount, in ml. */
  formulaPerDayMl: number;
  formulaCapMl: number;
  /** Bright Futures 4-month visit, 30–32 oz, converted at the AAP's 30 ml/oz. */
  formulaDailyBandMl: { min: number; max: number } | null;
  /** CDC / AAP: about every 3 to 4 hours in the first weeks and months. */
  formulaEveryHours: { min: number; max: number } | null;
};

export function formulaMlPerDay(weightG: number): number {
  if (!(weightG > 0)) throw new Error("weight must be positive");
  return (weightG / AAP_GRAMS_PER_POUND) * AAP_ML_PER_POUND;
}

/**
 * Descriptive ranges for a completed age in days.
 * Day 122 is the 4-month anchor used with the WHO age cuts (91 days is 3 months,
 * 122 is 4 months). Day 183 is the 6-month anchor.
 */
export function feedContext(ageDays: number, weightG: number): FeedContext {
  if (!Number.isInteger(ageDays) || ageDays < 0) throw new Error("ageDays must be a whole day");
  const fourMonths = 122;
  const sixMonths = 183;
  let feedsNote: FeedNote = "early";
  let feedsPerDay: FeedContext["feedsPerDay"] = { min: 8, max: 12 };
  if (ageDays >= sixMonths) {
    feedsNote = "sixToTwelve";
    feedsPerDay = null;
  } else if (ageDays >= fourMonths) {
    feedsNote = "onDemand";
    feedsPerDay = null;
  }

  let formulaPerFeed: FeedContext["formulaPerFeed"] = null;
  if (ageDays < 7) formulaPerFeed = { min: 30, max: 60, era: "firstWeek" };
  else if (ageDays < sixMonths) formulaPerFeed = { min: 90, max: 120, era: "endOfFirstMonth" };
  else formulaPerFeed = { min: 180, max: 240, era: "sixMonths" };

  return {
    ageDays,
    feedsPerDay,
    feedsNote,
    formulaPerFeed,
    formulaPerDayMl: formulaMlPerDay(weightG),
    formulaCapMl: AAP_FORMULA_CAP_ML,
    formulaDailyBandMl:
      ageDays >= fourMonths && ageDays < sixMonths ? { min: 900, max: 960 } : null,
    formulaEveryHours: ageDays >= 7 && ageDays < sixMonths ? { min: 3, max: 4 } : null,
  };
}
