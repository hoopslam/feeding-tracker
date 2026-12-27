type Fields = Record<string, string | number | boolean>;
export type Log = (level: "info" | "warn" | "error", event: string, fields?: Fields) => void;

/**
 * One JSON object per line. Log counts, job ids, and error codes only: never a push token,
 * a user or household id, or message text.
 */
export const log: Log = (level, event, fields = {}) => {
  console.log(JSON.stringify({ time: new Date().toISOString(), level, event, ...fields }));
};

export function reasonOf(error: unknown): string {
  return error instanceof Error ? error.message : "Unknown error";
}
