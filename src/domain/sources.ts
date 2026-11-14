export type Source = {
  id: string;
  title: string;
  url: string;
  detail: string;
};

/** Pages the ranges and charts are taken from. Shown on the sources screen. */
export const SOURCES: readonly Source[] = [
  {
    id: "kdca-2025",
    title: "KDCA standard immunization schedule (2025)",
    url: "https://nip.kdca.go.kr",
    detail:
      "질병관리청 국가예방접종 표준예방접종일정표(2025). The Care tab dates 0–24 month doses from the baby's birth date.",
  },
  {
    id: "who-lhfa",
    title: "WHO Child Growth Standards: length-for-age",
    url: "https://www.who.int/tools/child-growth-standards/standards/length-height-for-age",
    detail:
      "Length-for-age z-score LMS, boys and girls, months 0–24. This app joins those months into days 0–730. Height is stored in centimeters.",
  },
  {
    id: "who-wfa",
    title: "WHO Child Growth Standards: weight-for-age",
    url: "https://www.who.int/tools/child-growth-standards/standards/weight-for-age",
    detail:
      "Expanded z-score tables, boys and girls, columns Day, L, M, S. This app bundles days 0–730.",
  },
  {
    id: "who-wfa-boys",
    title: "WHO weight-for-age boys, z-score expanded table",
    url: "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/expanded-tables/wfa-boys-zscore-expanded-tables.xlsx?sfvrsn=65cce121_10",
    detail: "Source workbook for the boys LMS rows, downloaded 25 Oct 2026.",
  },
  {
    id: "who-wfa-girls",
    title: "WHO weight-for-age girls, z-score expanded table",
    url: "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-for-age/expanded-tables/wfa-girls-zscore-expanded-tables.xlsx?sfvrsn=f01bc813_10",
    detail: "Source workbook for the girls LMS rows, downloaded 25 Oct 2026.",
  },
  {
    id: "who-velocity",
    title: "WHO weight velocity standards",
    url: "https://www.who.int/tools/child-growth-standards/standards/weight-velocity",
    detail: "Birth-to-60-day g/day tables and 1-month weight increments.",
  },
  {
    id: "who-vel-boys",
    title: "WHO weight velocity, birth to 60 days, boys",
    url: "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-velocity/weight_vel_birth_to_60_days_boys.pdf?sfvrsn=e2f82d14_17",
    detail: "Empirical centiles by birth-weight group. No upper centile is published.",
  },
  {
    id: "who-vel-girls",
    title: "WHO weight velocity, birth to 60 days, girls",
    url: "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-velocity/weight_vel_birth_to_60_days_girls.pdf?sfvrsn=9de77002_11",
    detail: "Empirical centiles by birth-weight group. No upper centile is published.",
  },
  {
    id: "who-inc-boys",
    title: "WHO 1-month weight increments, boys",
    url: "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-velocity/ttt-weight-boys-1mon-z.xlsx?sfvrsn=96b0a570_7",
    detail: "Published centile columns. g/day divides those grams by the days in the interval.",
  },
  {
    id: "who-inc-girls",
    title: "WHO 1-month weight increments, girls",
    url: "https://cdn.who.int/media/docs/default-source/child-growth/child-growth-standards/indicators/weight-velocity/ttt-weight-girls-1mon-z.xlsx?sfvrsn=d2c6d0df_5",
    detail: "Published centile columns. g/day divides those grams by the days in the interval.",
  },
  {
    id: "who-licence",
    title: "WHO copyright and licensing",
    url: "https://www.who.int/about/policies/publishing/copyright",
    detail: "The bundled tables are used under CC BY-NC-SA 3.0 IGO.",
  },
  {
    id: "cdc-breast",
    title: "CDC: Newborn breastfeeding basics",
    url: "https://www.cdc.gov/infant-toddler-nutrition/breastfeeding/newborn-basics.html",
    detail:
      "8–12 breastfeeds in 24 hours is the figure used for the early months. The same page describes several wet diapers a day as a sign of intake.",
  },
  {
    id: "cdc-formula",
    title: "CDC: How much and how often to feed infant formula",
    url: "https://www.cdc.gov/infant-toddler-nutrition/formula-feeding/how-much-and-how-often.html",
    detail:
      "8–12 formula feeds for newborns, about every 3–4 hours in the first weeks and months, and about 5–6 times a day at 6–12 months including solid foods.",
  },
  {
    id: "aap-formula",
    title: "AAP HealthyChildren: Amount and schedule of formula feedings",
    url: "https://www.healthychildren.org/English/ages-stages/baby/formula-feeding/Pages/amount-and-schedule-of-formula-feedings.aspx",
    detail:
      "30–60 ml per feed in the first week, 90–120 ml by the end of the first month, 180–240 ml by 6 months, 75 ml per 453 g per day, and usually not above about 960 ml a day.",
  },
  {
    id: "aap-enough",
    title: "AAP HealthyChildren: Is your breastfed baby getting enough milk?",
    url: "https://www.healthychildren.org/English/ages-stages/baby/breastfeeding/Pages/How-to-Tell-if-Baby-is-Getting-Enough-Milk.aspx",
    detail:
      "8–12 feeds in 24 hours, weight loss of more than about 8–10% in the first days, and 6 or more wet diapers a day by 5 to 7 days of age. The wet-diaper chart uses that 6+ figure from day 5.",
  },
  {
    id: "aap-2m",
    title: "AAP Bright Futures: 2-month visit, information for parents",
    url: "https://www.aap.org/en/practice-management/bright-futures/bright-futures-family-centered-care/well-child-visits-parent-and-patient-education/bright-futures-information-for-parents-2-month-visit/",
    detail: "Expect to breastfeed 8 to 12 times in 24 hours.",
  },
  {
    id: "aap-4m",
    title: "AAP Bright Futures: 4-month visit, information for parents",
    url: "https://www.aap.org/en/practice-management/bright-futures/bright-futures-family-centered-care/well-child-visits-parent-and-patient-education/bright-futures-information-for-parents-4-month-visit/",
    detail: "Formula: about 30 to 32 oz a day, shown here as 900–960 ml. Feed on demand.",
  },
  {
    id: "aap-poop",
    title: "AAP HealthyChildren: The many colors of poop",
    url: "https://www.healthychildren.org/English/ages-stages/baby/pages/The-Many-Colors-of-Poop.aspx",
    detail:
      "Red, black, and white are colors to mention to a pediatrician. The first black stools, meconium, are expected. Yellow, green, and brown are described as usual. How often a baby poops varies, and a breastfed baby past about 6 weeks may go several days without one. The poop chart has no typical band for that reason.",
  },
];
