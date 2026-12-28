type ErrorShape = { message: string; code: string; status: number; name: string };

function readError(error: unknown): ErrorShape {
  const row = (error && typeof error === "object" ? error : {}) as Record<keyof ErrorShape, unknown>;
  return {
    message: typeof row.message === "string" ? row.message.toLowerCase() : "",
    code: typeof row.code === "string" ? row.code : "",
    status: typeof row.status === "number" ? row.status : 0,
    name: typeof row.name === "string" ? row.name : "",
  };
}

/** The server refused this one row for good, for example because its id is taken elsewhere. */
export class RowRejectedError extends Error {}

/** The database has not had supabase/migrations applied up to the revision cursor. */
export class ServerOutdatedError extends Error {
  constructor() {
    super("The sync server is missing its latest update");
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return readError(error).code === "23505";
}

/** Postgres and PostgREST codes for a column, table, or function that does not exist. */
export function isMissingFromSchema(error: unknown): boolean {
  return ["42703", "42P01", "42883", "PGRST202", "PGRST204", "PGRST205"].includes(readError(error).code);
}

export function isJwtError(error: unknown): boolean {
  const { code, status, message } = readError(error);
  if (code === "PGRST301" || code === "PGRST303" || status === 401) return true;
  return message.includes("jwt") || message.includes("not authenticated");
}

/**
 * True when the problem is this row, so the rest of the queue should still upload.
 * A network, auth, server, or unrecognized failure would hit every row, and stops the cycle.
 */
export function isRowFailure(error: unknown): boolean {
  if (error instanceof RowRejectedError) return true;
  if (isJwtError(error) || isMissingFromSchema(error)) return false;
  const { code, status } = readError(error);
  // 22: bad value. 23: constraint. 42501: refused by row level security.
  if (/^2[23]/.test(code) || code === "42501") return true;
  return status >= 400 && status < 500 && status !== 408 && status !== 429;
}

/** The session could not be refreshed right now. That is not a sign-out. */
export function isRetryableAuthError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { name, status, message } = readError(error);
  if (name === "AuthRetryableFetchError") return true;
  if (status === 0 || status >= 500 || status === 408 || status === 429) return true;
  return /network|fetch|timeout/.test(message);
}
