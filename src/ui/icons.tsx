import { View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import {
  Baby,
  ChartLine,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Cloud,
  CloudAlert,
  CloudCheck,
  CloudUpload,
  Droplet,
  EllipsisVertical,
  HandHeart,
  House,
  Info,
  Minus,
  Moon,
  NotebookPen,
  Palette,
  Pause,
  Play,
  Plus,
  Settings,
  Share2,
  Smartphone,
  Square,
  Sun,
  Timer,
  Trash2,
  X,
  type LucideIcon,
} from "lucide-react-native";

import type { DiaperKind } from "@/domain/types";

/**
 * Lucide, plus three Tabler outlines (MIT, https://github.com/tabler/tabler-icons)
 * drawn inline: `diaper`, `baby-bottle`, and `zzz`. `TummyIcon` was drawn for this app.
 */

export type IconProps = { color: string; size?: number };

function lucide(Icon: LucideIcon) {
  return function Glyph({ color, size = 24 }: IconProps) {
    return <Icon color={color} size={size} strokeWidth={2.4} />;
  };
}

export const SunIcon = lucide(Sun);
export const MoonIcon = lucide(Moon);
export const PlayIcon = lucide(Play);
export const MinusIcon = lucide(Minus);
export const PlusIcon = lucide(Plus);
export const InfoIcon = lucide(Info);
export const ChevronLeftIcon = lucide(ChevronLeft);
export const ChevronRightIcon = lucide(ChevronRight);
export const MoreIcon = lucide(EllipsisVertical);
export const BreastIcon = lucide(Baby);
export const CheckIcon = lucide(Check);
export const ClockIcon = lucide(Clock);
export const NoteIcon = lucide(NotebookPen);
export const ColorIcon = lucide(Palette);
export const PauseIcon = lucide(Pause);
export const ShareIcon = lucide(Share2);
export const DurationIcon = lucide(Timer);
export const TrashIcon = lucide(Trash2);
export const CloseIcon = lucide(X);
export const WetIcon = lucide(Droplet);
const DirtyIcon = lucide(Cloud);
export const PhoneOnlyIcon = lucide(Smartphone);
export const WaitingIcon = lucide(CloudUpload);
export const SyncedIcon = lucide(CloudCheck);
export const AttentionIcon = lucide(CloudAlert);

export const TAB_ICONS = {
  home: lucide(House),
  growth: lucide(ChartLine),
  care: lucide(HandHeart),
  settings: lucide(Settings),
};

export function StopIcon({ color, size = 18 }: IconProps) {
  return <Square color={color} fill={color} size={size} strokeWidth={2.4} />;
}

export function ChangeKindIcon({ kind, color, size = 24 }: IconProps & { kind: DiaperKind }) {
  if (kind === "pee") return <WetIcon color={color} size={size} />;
  if (kind === "poop") return <DirtyIcon color={color} size={size} />;
  return (
    <View style={{ flexDirection: "row" }}>
      <WetIcon color={color} size={size * 0.75} />
      <DirtyIcon color={color} size={size * 0.75} />
    </View>
  );
}

/** Tabler Icons `zzz`, MIT. */
export function SleepIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M4 12h6l-6 8h6" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M14 4h6l-6 8h6" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** A baby on its tummy, head up. */
export function TummyIcon({ color, size = 24 }: IconProps) {
  const line = { stroke: color, strokeWidth: 2.4, strokeLinecap: "round", strokeLinejoin: "round" } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Circle cx={17.5} cy={7.5} r={4} {...line} />
      <Path d="M14 12.5C11 13.5 9.5 11 6.5 11a4 4 0 0 0 0 8H20" {...line} />
      <Path d="M14.5 13.5V19" {...line} />
    </Svg>
  );
}

/** Tabler Icons `baby-bottle`, MIT. */
export function BottleIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path d="M5 10h14" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 2v2" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 4a5 5 0 0 1 5 5v11a2 2 0 0 1 -2 2h-6a2 2 0 0 1 -2 -2v-11a5 5 0 0 1 5 -5z" stroke={color} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Tabler Icons `diaper`, MIT. */
export function DiaperIcon({ color, size = 24 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M3 8.323c0 -.579 0 -.868 .044 -1.11a2.7 2.7 0 0 1 2.17 -2.169c.239 -.044 .529 -.044 1.109 -.044h11.353c.579 0 .868 0 1.11 .044a2.7 2.7 0 0 1 2.169 2.17c.044 .24 .044 .53 .044 1.11v2.676a9 9 0 0 1 -18 0l.001 -2.677"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path d="M17 9h4" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M3 9h4" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M14.25 19.7v-1.4a6.3 6.3 0 0 1 6.3 -6.3" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
      <Path d="M9.75 19.7v-1.4a6.3 6.3 0 0 0 -6.3 -6.3" stroke={color} strokeWidth={2.4} strokeLinecap="round" />
    </Svg>
  );
}
