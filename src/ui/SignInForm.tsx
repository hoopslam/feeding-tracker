import { useState } from "react";

import type { MessageKey } from "@/i18n";
import { useAccount } from "@/state/account";
import { useT } from "@/state/settings";
import { sendEmailCode, verifyEmailCode } from "@/sync/auth";
import { syncNow } from "@/sync/engine";
import { signInWithGoogle } from "@/sync/google";
import { Button, Problem, TextField } from "@/ui/controls";
import { Muted } from "@/ui/text";

const CODE_LENGTH = 6;

/** Google, or a link sent by email. Used where signing in is the next step. */
export function SignInForm() {
  const { linkFailed } = useAccount();
  const t = useT();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<MessageKey | null>(linkFailed ? "emailSignInFailed" : null);

  const run = async (task: () => Promise<void>, failure: MessageKey) => {
    setBusy(true);
    setProblem(null);
    try {
      await task();
    } catch (error) {
      const closed = error instanceof Error && /cancel|dismiss/i.test(error.message);
      if (!closed) setProblem(failure);
    }
    setBusy(false);
  };

  return (
    <>
      <Button
        kind="primary"
        label={t("continueWithGoogle")}
        busy={busy}
        onPress={() =>
          void run(async () => {
            await signInWithGoogle();
            await syncNow();
          }, "googleFailed")
        }
      />
      <TextField
        label={t("orEmail")}
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
        autoComplete="email"
        placeholder="name@email.com"
      />
      <Button
        label={t("sendEmailLink")}
        disabled={busy || !email.includes("@")}
        onPress={() =>
          void run(async () => {
            await sendEmailCode(email);
            setSent(true);
          }, "emailSignInFailed")
        }
      />
      {sent ? (
        <>
          <Muted accessibilityLiveRegion="polite">{t("emailSent")}</Muted>
          <TextField
            label={t("emailCode")}
            value={code}
            onChangeText={(text) => setCode(text.replace(/\D/g, "").slice(0, CODE_LENGTH))}
            keyboardType="number-pad"
            autoComplete="one-time-code"
          />
          <Button
            label={t("signIn")}
            disabled={busy || code.length < CODE_LENGTH}
            onPress={() =>
              void run(async () => {
                await verifyEmailCode(email, code);
                await syncNow();
              }, "emailSignInFailed")
            }
          />
        </>
      ) : null}
      <Problem text={problem ? t(problem) : null} />
    </>
  );
}
