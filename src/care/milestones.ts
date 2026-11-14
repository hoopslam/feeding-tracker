import type { MessageKey } from "@/i18n";

/** CDC Learn the Signs. Act Early. (2022) "most babies by" items, plus early tummy time. Static. */
export const MILESTONES: { age: MessageKey; items: MessageKey[] }[] = [
  { age: "msMonth1", items: ["ms1Head", "ms1Tummy"] },
  { age: "msMonth2", items: ["ms2Smile", "ms2Head"] },
  { age: "msMonth4", items: ["ms4Head", "ms4Coo"] },
  { age: "msMonth6", items: ["ms6Roll", "ms6Laugh"] },
  { age: "msMonth9", items: ["ms9Sit"] },
  { age: "msMonth12", items: ["ms12Stand", "ms12Walk", "ms12Words", "ms12Wave"] },
  { age: "msMonth15", items: ["ms15Steps", "ms15Words"] },
  { age: "msMonth18", items: ["ms18Walk"] },
  { age: "msMonth24", items: ["ms24Words"] },
];
