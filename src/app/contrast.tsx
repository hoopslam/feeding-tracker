import { useLocalSearchParams, useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { ContrastCards } from "@/ui/ContrastCards";

export default function ContrastScreen() {
  const router = useRouter();
  const app = useApp();
  const params = useLocalSearchParams<{ index?: string }>();
  const index = Number(Array.isArray(params.index) ? params.index[0] : params.index);
  return (
    <ContrastCards
      initialIndex={Number.isFinite(index) ? index : 0}
      closeLabel={translate(app.locale, "sootheClose")}
      playLabel={translate(app.locale, "soothePlay")}
      pauseLabel={translate(app.locale, "soothePause")}
      onClose={() => router.back()}
    />
  );
}
