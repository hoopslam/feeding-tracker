type Source = {
  id: string;
  title: string;
  url: string;
  detail: string;
};

/** Pages the growth bands and the stool-color note are taken from. Shown on the Sources screen. */
export const SOURCES: readonly Source[] = [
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
    id: "who-lhfa",
    title: "WHO Child Growth Standards: length-for-age",
    url: "https://www.who.int/tools/child-growth-standards/standards/length-height-for-age",
    detail:
      "Length-for-age z-score LMS, boys and girls, months 0–24. This app joins those months into days 0–730. Height is stored in centimeters.",
  },
  {
    id: "who-licence",
    title: "WHO copyright and licensing",
    url: "https://www.who.int/about/policies/publishing/copyright",
    detail: "The bundled tables are used under CC BY-NC-SA 3.0 IGO.",
  },
  {
    id: "aap-poop",
    title: "AAP HealthyChildren: The many colors of poop",
    url: "https://www.healthychildren.org/English/ages-stages/baby/pages/The-Many-Colors-of-Poop.aspx",
    detail:
      "Red, black, and white are colors to mention to a pediatrician. The first black stools, meconium, are expected. Yellow, green, and brown are described as usual.",
  },
];
