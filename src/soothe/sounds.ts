import { Activity, Bird, Bug, CloudRain, Droplets, Heart, TrainFront, Wind } from "lucide-react-native";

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
  birds: require("../../assets/audio/birds.m4a"),
  shhh: require("../../assets/audio/shhh.m4a"),
} as const;

export const SOUNDS = [
  { id: "heartbeat", label: "soundHeartbeat", Icon: Heart },
  { id: "brown", label: "soundBrown", Icon: Activity },
  { id: "rain", label: "soundRain", Icon: CloudRain },
  { id: "waterflow", label: "soundWater", Icon: Droplets },
  { id: "train", label: "soundTrain", Icon: TrainFront },
  { id: "crickets", label: "soundCrickets", Icon: Bug },
  { id: "birds", label: "soundBirds", Icon: Bird },
  { id: "shhh", label: "soundShush", Icon: Wind },
] as const;

export type SoundId = (typeof SOUNDS)[number]["id"];
