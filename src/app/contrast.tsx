import { useRouter } from "expo-router";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { ContrastCards } from "@/ui/ContrastCards";

export default function ContrastScreen() {
  const router = useRouter();
  const app = useApp();
  return <ContrastCards closeLabel={translate(app.locale, "sootheClose")} onClose={() => router.back()} />;
}
