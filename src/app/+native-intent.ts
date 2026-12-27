import { inviteCodeFromUrl } from "@/sync/config";

/**
 * Turns links into the app into screens. A sign-in link has no screen of its own,
 * so it opens Sharing, which shows whether it worked. The root layout uses its code.
 */
export function redirectSystemPath({ path }: { path: string }): string {
  if (path.includes("auth-callback")) return "/sharing";
  const invite = inviteCodeFromUrl(path);
  return invite ? `/join?code=${invite}` : path;
}
