import { useEffect, useState } from "react";
import { Platform, useColorScheme } from "react-native";

export const palette = {
  light: {
    bg: "#F3EDE4",
    card: "#FFFBF7",
    ink: "#241C16",
    muted: "#5C534C",
    line: "#E4D9CC",
    accent: "#1F6F68",
    onAccent: "#F4FFFD",
    left: "#1F6F68",
    right: "#A85A3A",
    bottle: "#31456E",
    danger: "#8C3A32",
    bandOuter: "#E4DCD2",
    bandInner: "#D2C8BC",
    median: "#7A7168",
    point: "#1F6F68",
  },
  dark: {
    bg: "#14110E",
    card: "#221C17",
    ink: "#F6F0E8",
    muted: "#C4B6A8",
    line: "#3A322B",
    accent: "#3CB6AC",
    onAccent: "#10211F",
    left: "#3CB6AC",
    right: "#E08A62",
    bottle: "#9BB0D0",
    danger: "#E7A59E",
    bandOuter: "#2C2824",
    bandInner: "#3C352F",
    median: "#C4B6A8",
    point: "#3CB6AC",
  },
} as const;

export type Colors = { [Key in keyof typeof palette.light]: string };

export function useColors(): Colors {
  const [hydrated, setHydrated] = useState(Platform.OS !== "web");
  useEffect(() => {
    setHydrated(true);
  }, []);
  const scheme = useColorScheme();
  return hydrated && scheme === "dark" ? palette.dark : palette.light;
}
