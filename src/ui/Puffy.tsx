import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { LIP, radius } from "@/ui/theme";

/** A round button face with a darker edge under it. It is `LIP` taller than it is wide. */
export function Puffy({ size, fill, lip, children }: { size: number; fill: string; lip: string; children: ReactNode }) {
  return (
    <View style={[styles.lip, { backgroundColor: lip }]}>
      <View style={[styles.face, { width: size, height: size, backgroundColor: fill }]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  lip: { borderRadius: radius.round, paddingBottom: LIP },
  face: { borderRadius: radius.round, alignItems: "center", justifyContent: "center" },
});
