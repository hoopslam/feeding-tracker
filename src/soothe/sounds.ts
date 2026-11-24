import { Activity, Bug, CloudRain, Droplets, Heart, TrainFront, Waves } from "lucide-react-native";

/**
 * One row per Care sound.
 * To use your own loop: add assets/audio/<id>.m4a, add that key to AUDIO, and set asset to that key.
 */
export const AUDIO = {
  brown: require("../../assets/audio/brown.m4a"),
  heartbeat: require("../../assets/audio/heartbeat.m4a"),
  rain: require("../../assets/audio/rain.m4a"),
  waves: require("../../assets/audio/waves.m4a"),
  waterflow: require("../../assets/audio/waterflow.m4a"),
  train: require("../../assets/audio/train.m4a"),
  crickets: require("../../assets/audio/crickets.m4a"),
} as const;

export type SoundAsset = keyof typeof AUDIO;

export const SOUNDS = [
  { id: "heartbeat", label: "sootheHeart", Icon: Heart, asset: "heartbeat" },
  { id: "brown", label: "sootheBrown", Icon: Activity, asset: "brown" },
  { id: "waves", label: "sootheWaves", Icon: Waves, asset: "waves" },
  { id: "rain", label: "sootheRain", Icon: CloudRain, asset: "rain" },
  { id: "waterflow", label: "sootheWater", Icon: Droplets, asset: "waterflow" },
  { id: "train", label: "sootheTrain", Icon: TrainFront, asset: "train" },
  { id: "crickets", label: "sootheCrickets", Icon: Bug, asset: "crickets" },
] as const;

export type SoundId = (typeof SOUNDS)[number]["id"];
