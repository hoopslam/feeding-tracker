import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import { translate } from "@/i18n";
import { useApp } from "@/state/AppState";
import { useColors } from "@/ui/theme";
import { BigButton, FieldLabel, Muted, NavBar, Screen, TextField, Title } from "@/ui/ui";

export default function JoinScreen() {
  const app = useApp();
  const router = useRouter();
  const colors = useColors();
  const t = (key: Parameters<typeof translate>[1]) => translate(app.locale, key);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const signedIn = app.account.phase !== "signed-out" && app.account.email;

  useEffect(() => {
    let cancelled = false;
    void app.getSetting("pendingInviteCode").then((value) => {
      if (!cancelled && value) setCode(value);
    });
    return () => {
      cancelled = true;
    };
  }, [app.getSetting]);

  const leave = () => {
    if (app.baby) router.replace("/");
    else router.replace("/onboarding");
  };

  return (
    <Screen>
      <NavBar title={t("joinTitle")} backLabel={t("back")} onBack={leave} />
      <ScrollView contentContainerStyle={styles.content}>
        <Title>{t("joinTitle")}</Title>
        <Muted>{signedIn ? t("joinHint") : t("signInToJoin")}</Muted>
        <View style={styles.block}>
          <FieldLabel>{t("joinCode")}</FieldLabel>
          <TextField
            label={t("joinCode")}
            value={code}
            onChangeText={(value) => setCode(value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6))}
            autoCapitalize="characters"
            maxLength={6}
            placeholder="ABC234"
          />
        </View>
        {signedIn ? (
          <BigButton
            label={busy ? "…" : t("joinSubmit")}
            background={colors.primaryStrong}
            color={colors.onAccent}
            onPress={() => {
              setBusy(true);
              setProblem(null);
              void app
                .acceptCode(code)
                .then(() => router.replace("/"))
                .catch(() => setProblem(t("joinFailed")))
                .finally(() => setBusy(false));
            }}
          />
        ) : (
          <BigButton
            label={t("verifyCode")}
            background={colors.primaryStrong}
            color={colors.onAccent}
            onPress={() => router.push("/settings")}
          />
        )}
        {problem ? <Text style={{ color: colors.danger }}>{problem}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: 20, gap: 16, paddingBottom: 40 },
  block: { gap: 6 },
});
