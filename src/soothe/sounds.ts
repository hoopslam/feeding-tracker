import { Activity, CloudRain, Droplets, Fan, Heart, TrainFront, Waves, Bug } from "lucide-react-native";

/**
 * One row per Soothe button.
 * `asset` is the file key in AUDIO. Buttons without their own recording use `heartbeat`.
 * To use your own loop: add assets/audio/<id>.m4a, add that key to AUDIO, and set asset to that key.
 */
export const AUDIO = {
  brown: require("../../assets/audio/brown.m4a"),
  heartbeat: require("../../assets/audio/heartbeat.m4a"),
  rain: require("../../assets/audio/rain.m4a"),
} as const;

export type SoundAsset = keyof typeof AUDIO;

export const SOUNDS = [
  { id: "heartbeat", label: "sootheHeart", Icon: Heart, asset: "heartbeat" },
  { id: "brown", label: "sootheBrown", Icon: Activity, asset: "brown" },
  { id: "rain", label: "sootheRain", Icon: CloudRain, asset: "rain" },
  { id: "waves", label: "sootheWaves", Icon: Waves, asset: "heartbeat" },
  { id: "stream", label: "sootheStream", Icon: Droplets, asset: "heartbeat" },
  { id: "crickets", label: "sootheCrickets", Icon: Bug, asset: "heartbeat" },
  { id: "fan", label: "sootheFan", Icon: Fan, asset: "heartbeat" },
  { id: "dryer", label: "sootheDryer", Icon: TrainFront, asset: "heartbeat" },
] as const;

export type SoundId = (typeof SOUNDS)[number]["id"];
