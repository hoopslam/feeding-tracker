import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Share, StyleSheet, View } from "react-native";

import type { MessageKey } from "@/i18n";
import { useAccount, useAccountActions } from "@/state/account";
import { useLog } from "@/state/log";
import { useT } from "@/state/settings";
import { signOutAccount } from "@/sync/auth";
import { createInvite, listMyHouseholds, removeMember, type HouseholdChoice, type HouseholdMember } from "@/sync/engine";
import { signOutGoogle } from "@/sync/google";
import { confirmAction } from "@/ui/confirm";
import { Button, Problem } from "@/ui/controls";
import { Section } from "@/ui/layout";
import { NotificationsSection } from "@/ui/NotificationsSection";
import { Muted, Text } from "@/ui/text";
import { space, useColors } from "@/ui/theme";

/** Everything a signed-in parent can do about who shares this log. */
export function HouseholdSection() {
  const account = useAccount();
  const { baby } = useLog();
  const { leaveHousehold, switchHousehold } = useAccountActions();
  const router = useRouter();
  const t = useT();
  const others = useOtherLogs();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<MessageKey | null>(null);
  const [invited, setInvited] = useState(false);
  const isOwner = account.members.some((member) => member.userId === account.userId && member.role === "owner");

  const run = async (task: () => Promise<void>, failure: MessageKey) => {
    setBusy(true);
    setProblem(null);
    try {
      await task();
    } catch {
      setProblem(failure);
    }
    setBusy(false);
  };

  const invite = async () => {
    const { code, link } = await createInvite();
    const shared = await Share.share({ message: t("inviteMessage", { code, link }) });
    setInvited(shared.action !== Share.dismissedAction);
  };

  const remove = async (member: HouseholdMember) => {
    const name = { name: member.displayName };
    if (!(await confirmAction(t("removeTitle", name), t("removeBody", name), t("remove"), t("cancel")))) return;
    await run(() => removeMember(member.userId), "removeFailed");
  };

  const leave = async () => {
    if (!(await confirmAction(t("leaveTitle"), t("leaveBody"), t("leave"), t("cancel")))) return;
    await run(leaveHousehold, "leaveFailed");
  };

  return (
    <>
      <Section title={t("household")}>
        {account.members.map((member) => (
          <MemberRow
            key={member.userId}
            member={member}
            isMe={member.userId === account.userId}
            onRemove={isOwner && member.userId !== account.userId ? () => void remove(member) : null}
          />
        ))}
        {baby ? (
          <Button kind="primary" label={t("invitePartner")} busy={busy} onPress={() => void run(invite, "inviteFailed")} />
        ) : null}
        {invited ? <Muted accessibilityLiveRegion="polite">{t("inviteShared")}</Muted> : null}
        <Button label={t("joinLog")} onPress={() => router.push("/join")} />
        <Problem text={problem ? t(problem) : null} />
      </Section>
      {others.length > 0 ? (
        <Section title={t("otherLogs")}>
          <Muted>{t("otherLogsHint")}</Muted>
          {others.map((household) => (
            <Button
              key={household.id}
              label={t("openLog", { name: household.name })}
              disabled={busy}
              onPress={() => void run(() => switchHousehold(household.id), "switchFailed")}
            />
          ))}
        </Section>
      ) : null}
      <NotificationsSection />
      <Section title={t("account")}>
        <Muted>{t("signedInAs", { email: account.email ?? "" })}</Muted>
        <Button
          label={t("signOut")}
          disabled={busy}
          onPress={() =>
            void run(async () => {
              await signOutGoogle();
              await signOutAccount();
            }, "signOutFailed")
          }
        />
        {account.members.length > 1 ? (
          <Button kind="danger" label={t("leave")} disabled={busy} onPress={() => void leave()} />
        ) : null}
      </Section>
    </>
  );
}

function MemberRow({
  member,
  isMe,
  onRemove,
}: {
  member: HouseholdMember;
  isMe: boolean;
  onRemove: (() => void) | null;
}) {
  const colors = useColors();
  const t = useT();
  return (
    <View style={[styles.member, { borderColor: colors.border }]}>
      <View style={styles.fill}>
        <Text variant="strong">{isMe ? `${member.displayName} (${t("you")})` : member.displayName}</Text>
        <Muted>{t(member.role)}</Muted>
      </View>
      {onRemove ? <Button small kind="danger" label={t("remove")} onPress={onRemove} /> : null}
    </View>
  );
}

/** Logs this account can open besides the one on screen. */
function useOtherLogs(): readonly HouseholdChoice[] {
  const { householdId } = useLog();
  const { userId } = useAccount();
  const [households, setHouseholds] = useState<readonly HouseholdChoice[]>([]);
  useEffect(() => {
    let left = false;
    listMyHouseholds()
      .then((found) => {
        if (!left) setHouseholds(found);
      })
      // Offline there is nothing to switch to, and the sync card above already says so.
      .catch(() => undefined);
    return () => {
      left = true;
    };
  }, [householdId, userId]);
  return households.filter((household) => household.id !== householdId);
}

const styles = StyleSheet.create({
  member: { minHeight: 56, flexDirection: "row", alignItems: "center", gap: space.m, borderBottomWidth: 1 },
  fill: { flex: 1 },
});
