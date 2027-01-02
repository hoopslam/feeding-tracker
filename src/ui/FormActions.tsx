import { StyleSheet, View } from "react-native";

import { useT } from "@/state/settings";
import { Button } from "@/ui/controls";
import { CheckIcon, TrashIcon } from "@/ui/icons";
import { space } from "@/ui/theme";

/** The last row of every form: Delete when there is something to delete, then a wider Save. */
export function FormActions({
  color = "primary",
  saving,
  onSave,
  onDelete,
}: {
  color?: "primary" | "feed" | "change" | "sleep" | "tummy";
  saving: boolean;
  onSave: () => void;
  onDelete?: () => void;
}) {
  const t = useT();
  return (
    <View style={styles.row}>
      {onDelete ? (
        <View style={styles.remove}>
          <Button kind="danger" label={t("deleteEntry")} icon={(tone) => <TrashIcon color={tone} size={18} />} onPress={onDelete} />
        </View>
      ) : null}
      <View style={styles.save}>
        <Button kind={color} label={t("save")} icon={(tone) => <CheckIcon color={tone} size={20} />} busy={saving} onPress={onSave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: space.s, marginTop: space.s },
  remove: { flex: 2 },
  save: { flex: 3 },
});
