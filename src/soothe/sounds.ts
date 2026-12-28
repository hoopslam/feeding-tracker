import { Activity, Bug, CloudRain, Droplets, Heart, TrainFront } from "lucide-react-native";

/**
 * One row per Care sound.
 * To use your own loop, replace assets/audio/<id>.m4a.
 */
export const AUDIO = {
  brown: require("../../assets/audio/brown.m4a"),
  heartbeat: require("../../assets/audio/heartbeat.m4a"),
  rain: require("../../assets/audio/rain.m4a"),
  waterflow: require("../../assets/audio/waterflow.m4a"),
  train: require("../../assets/audio/train.m4a"),
  crickets: require("../../assets/audio/crickets.m4a"),
} as const;

export const SOUNDS = [
  { id: "heartbeat", label: "soundHeartbeat", Icon: Heart },
  { id: "brown", label: "soundBrown", Icon: Activity },
  { id: "rain", label: "soundRain", Icon: CloudRain },
  { id: "waterflow", label: "soundWater", Icon: Droplets },
  { id: "train", label: "soundTrain", Icon: TrainFront },
  { id: "crickets", label: "soundCrickets", Icon: Bug },
] as const;

export type SoundId = (typeof SOUNDS)[number]["id"];
