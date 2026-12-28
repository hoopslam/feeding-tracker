import { useLocalSearchParams } from "expo-router";

import { ContrastCards } from "@/ui/ContrastCards";
import { useGoBack } from "@/ui/useGoBack";

export default function ContrastScreen() {
  const { index } = useLocalSearchParams<{ index?: string }>();
  return <ContrastCards initialIndex={Number(index) || 0} onClose={useGoBack()} />;
}
