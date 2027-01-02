import type { Session } from "@/domain/session";

/** What the baby is doing, for the picture on Home. */
export type Mood = "happy" | "feeding" | "sleeping" | "tummy";

export const MOODS: readonly Mood[] = ["happy", "feeding", "sleeping", "tummy"];

/** Photos the parents chose. Each one is optional. */
export type Photos = Partial<Record<Mood, string>>;

export function moodFor(running: Session | null): Mood {
  if (!running) return "happy";
  if (running.kind === "tummy") return "tummy";
  return running.kind === "feed" ? "feeding" : "sleeping";
}

/** The photo for a mood, or else the everyday one. Null means the drawn character. */
export function photoFor(photos: Photos, mood: Mood): string | null {
  return photos[mood] ?? photos.happy ?? null;
}
