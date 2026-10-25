import { useState } from "react";
import { Share, StyleSheet, Text, View } from "react-native";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { BigButton, FieldLabel, Muted, TextField } from "@/ui/ui";

export function AccountPanel() {
  const app = useApp();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1], vars?: Record<string, string | number>) =>
    translate(app.locale, key, vars);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [codeSent, setCodeSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  const account = app.account;
  const signedIn = account.phase !== "signed-out" && account.email;

  const run = async (action: () => Promise<void>, failure: string) => {
    setBusy(true);
    setProblem(null);
    setNotice(null);
    try {
      await action();
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : "";
      if (/cancel|dismiss/i.test(message)) return;
      setProblem(failure);
    } finally {
      setBusy(false);
    }
  };

  const status = (() => {
    if (account.phase === "signed-out") return t("syncSignedOut");
    if (account.phase === "offline") return t("syncOffline");
    if (account.phase === "syncing") return t("syncSyncing");
    if (account.phase === "error") return t("syncError", { message: account.message ?? "" });
    if (account.lastSyncedAt) {
      const time = new Date(account.lastSyncedAt).toLocaleString(app.locale === "ko" ? "ko-KR" : "en-US");
      return t("syncIdle", { time });
    }
    return t("syncNever");
  })();

  return (
    <View style={styles.block}>
      <FieldLabel>{t("accountTitle")}</FieldLabel>
      <Muted>{signedIn ? t("signedInAs", { email: account.email ?? "" }) : t("accountHint")}</Muted>
      <Muted>{status}</Muted>
      {account.members.length > 0 ? (
        <View style={styles.block}>
          <FieldLabel>{t("membersTitle")}</FieldLabel>
          {account.members.map((member) => (
            <Text key={member.userId} style={{ color: colors.ink, fontSize: 16 }}>
              {member.displayName} · {member.role === "owner" ? t("memberOwner") : t("memberCaregiver")}
            </Text>
          ))}
        </View>
      ) : null}
      {signedIn ? (
        <>
          <BigButton
            label={busy ? "…" : t("invitePartner")}
            background={colors.accent}
            color={colors.onAccent}
            onPress={() =>
              void run(async () => {
                const invite = await app.createInvite();
                const result = await Share.share({
                  message: t("inviteMessage", { code: invite.code, link: invite.link }),
                });
                if (result.action === Share.dismissedAction) return;
                setNotice(t("inviteShared"));
              }, t("inviteFailed"))
            }
          />
          {notice ? <Muted>{notice}</Muted> : null}
          <BigButton
            label={t("syncNow")}
            background={colors.card}
            color={colors.ink}
            onPress={() => void run(() => app.syncNow(), t("syncError", { message: "" }))}
          />
          <BigButton
            label={t("signOut")}
            background={colors.card}
            color={colors.ink}
            onPress={() => void run(() => app.signOut(), t("authFailed"))}
          />
        </>
      ) : (
        <>
          <BigButton
            label={busy ? "…" : t("continueWithGoogle")}
            background={colors.accent}
            color={colors.onAccent}
            onPress={() => void run(() => app.signInWithGoogle(), t("googleFailed"))}
          />
          <Muted>{t("emailInstead")}</Muted>
          <FieldLabel>{t("accountEmail")}</FieldLabel>
          <TextField
            label={t("accountEmail")}
            value={email}
            onChangeText={setEmail}
            keyboard="email-address"
            autoCapitalize="none"
            placeholder="name@email.com"
          />
          <BigButton
            label={busy ? "…" : t("sendCode")}
            background={colors.card}
            color={colors.ink}
            onPress={() =>
              void run(async () => {
                await app.sendCode(email);
                setCodeSent(true);
              }, t("authFailed"))
            }
          />
          {codeSent ? (
            <>
              <Muted>{t("codeSent")}</Muted>
              <Muted>{t("codeOptional")}</Muted>
              <FieldLabel>{t("codeLabel")}</FieldLabel>
              <TextField
                label={t("codeLabel")}
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, 6))}
                keyboard="number-pad"
                maxLength={6}
                placeholder="123456"
              />
              <BigButton
                label={busy ? "…" : t("verifyCode")}
                background={colors.accent}
                color={colors.onAccent}
                onPress={() => void run(() => app.verifyCode(email, code), t("authFailed"))}
              />
            </>
          ) : null}
          {notice ? <Muted>{notice}</Muted> : null}
        </>
      )}
      {problem || (!signedIn && app.authProblem) ? (
        <Text style={{ color: colors.danger }}>{problem ?? t("authFailed")}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { gap: 8 },
});
