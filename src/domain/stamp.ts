/**
 * The `updatedAt` for a new version of a row.
 * Sync keeps the newest stamp, so a phone clock that moved backwards must not
 * produce an edit that looks older than the version it replaces.
 */
export function nextStamp(previous: string, nowIso: string): string {
  const before = Date.parse(previous);
  return Date.parse(nowIso) > before ? nowIso : new Date(before + 1).toISOString();
}
