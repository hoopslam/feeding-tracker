import type { PushMessage } from "./expo.ts";
import type { Device, Job } from "./queue.ts";

const TEXT = {
  en: { feed: "A feed was logged.", diaper: "A diaper change was logged.", sleep: "A sleep was logged.", tummy: "Tummy time was logged." },
  ko: { feed: "수유가 기록되었어요.", diaper: "기저귀 교체가 기록되었어요.", sleep: "수면이 기록되었어요.", tummy: "터미타임이 기록되었어요." },
};

/** Shown on a lock screen, so it names neither the baby nor the caregiver. */
export function messageFor(job: Job, device: Device): PushMessage {
  const text = device.locale === "ko" ? TEXT.ko : TEXT.en;
  return {
    to: device.token,
    title: "Baby Log",
    body: text[job.event_kind],
    sound: "default",
    channelId: "default",
    ttl: 3600,
  };
}
