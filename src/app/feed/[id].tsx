import { Pressable } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";

import { isBreastOpen, stopFeed } from "@/domain/feeds";
import { activeSleep } from "@/domain/sleep";
import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { FeedEditor } from "@/ui/FeedEditor";
import { TrashIcon } from "@/ui/icons";
import { LiveFeed } from "@/ui/LiveFeed";
import { useColors } from "@/ui/theme";
import { confirmAction, Muted, NavBar, Screen } from "@/ui/ui";

export default function FeedScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const feedId = Array.isArray(id) ? id[0] : id;
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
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

  const latestFeed = [...app.feeds].sort((a, b) => b.startedAt.localeCompare(a.startedAt))[0];
  const prepareResume = async () => {
    const nowIso = new Date().toISOString();
    const sleep = activeSleep(app.sleeps);
    const other = app.feeds.find((item) => item.id !== feed.id && item.endedAt == null);
    if (!sleep && !other) return true;
    const ok = await confirmAction(t("replaceTimerTitle"), t("replaceTimerBody"), t("replaceTimerYes"), t("cancel"));
    if (!ok) return false;
    if (sleep) await app.persistSleep({ ...sleep, endedAt: nowIso, updatedAt: nowIso });
    if (other?.kind === "breast") await app.persistFeed(stopFeed(other, nowIso));
    else if (other) {
      await app.persistFeed({
        ...other,
        endedAt: nowIso,
        bottleMl: other.bottleMl ?? 90,
        bottleContents: other.bottleContents ?? "formula",
        updatedAt: nowIso,
      });
    }
    return true;
  };

  return (
    <Screen>
      <NavBar
        title={feed.endedAt == null ? t("inProgress") : t("edit")}
        backLabel={t("back")}
        onBack={() => router.back()}
        trailing={
          isBreastOpen(feed) ? null : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("delete")}
              hitSlop={8}
              onPress={() => {
                void confirmAction(t("deleteFeedTitle"), t("deleteFeedBody"), t("delete"), t("cancel")).then(async (ok) => {
                  if (!ok) return;
                  await app.removeFeed(feed.id);
                  router.back();
                });
              }}
            >
              <TrashIcon color={colors.trash} size={22} />
            </Pressable>
          )
        }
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
          canResume={latestFeed?.id === feed.id && feed.endedAt != null}
          onPrepareResume={prepareResume}
          onSave={app.persistFeed}
        />
      )}
    </Screen>
  );
}
