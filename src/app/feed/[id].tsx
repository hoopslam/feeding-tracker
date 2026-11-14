import { useLocalSearchParams, useRouter } from "expo-router";

import { isBreastOpen } from "@/domain/feeds";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { FeedEditor } from "@/ui/FeedEditor";
import { LiveFeed } from "@/ui/LiveFeed";
import { Muted, NavBar, Screen } from "@/ui/ui";

export default function FeedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const feedId = Array.isArray(id) ? id[0] : id;
  const app = useApp();
  const router = useRouter();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const feed = app.feeds.find((item) => item.id === feedId);
  const baby = app.baby;

  if (!baby) return null;
  if (!feed) {
    return (
      <Screen>
        <NavBar title={t("edit")} backLabel={t("back")} onBack={() => router.back()} />
        <Muted>{t("missingFeed")}</Muted>
      </Screen>
    );
  }

  return (
    <Screen>
      <NavBar
        title={feed.endedAt == null ? t("inProgress") : t("edit")}
        backLabel={t("back")}
        onBack={() => router.back()}
      />
      {isBreastOpen(feed) ? (
        <LiveFeed
          feed={feed}
          locale={app.locale}
          onSave={app.persistFeed}
          onStarted={(next) => router.replace(`/feed/${next.id}`)}
        />
      ) : (
        <FeedEditor
          locale={app.locale}
          householdId={app.householdId}
          babyId={baby.id}
          existing={feed}
          onSave={app.persistFeed}
          onDelete={app.removeFeed}
        />
      )}
    </Screen>
  );
}
