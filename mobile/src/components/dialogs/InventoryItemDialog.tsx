import { StyleSheet, Text, View } from "react-native";

import Dialog, { type FormDialogProps } from "@/components/dialogs/Dialog";
import FormInput from "@/components/ui/FormInput";

import type { InventoryItemDraft } from "@/features/inventories/types";

import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type InventoryItemDialogProps = FormDialogProps & {
  draft: InventoryItemDraft;
  onChange: (draft: InventoryItemDraft) => void;
};

export default function InventoryItemDialog({ draft, onChange, ...dialog }: InventoryItemDialogProps) {
  const editable = !dialog.busy && !dialog.disabled;

  function updateField(key: keyof InventoryItemDraft, value: string) {
    onChange({ ...draft, [key]: value });
  }

  return (
    <Dialog {...dialog} confirmDisabled={!draft.name.trim()}>
      <FormInput
        label="Item name"
        value={draft.name}
        onChangeText={(value) => updateField("name", value)}
        editable={editable}
        autoFocus
      />

      <View style={sharedStyles.formField}>
        <View style={sharedStyles.separator} />
        <Text style={sharedStyles.subtitle}>Stock details (optional)</Text>

        <View style={styles.stockRow}>
          <View style={sharedStyles.itemDetails}>
            <FormInput
              label="Quantity"
              value={draft.quantity}
              onChangeText={(value) => updateField("quantity", value)}
              keyboardType="decimal-pad"
              maxLength={50}
              editable={editable}
            />
          </View>

          <View style={sharedStyles.itemDetails}>
            <FormInput
              label="Unit"
              value={draft.unit}
              onChangeText={(value) => updateField("unit", value)}
              maxLength={50}
              editable={editable}
            />
          </View>
        </View>
      </View>

      <FormInput
        label="Low-stock threshold"
        value={draft.lowStockThreshold}
        onChangeText={(value) => updateField("lowStockThreshold", value)}
        keyboardType="decimal-pad"
        maxLength={50}
        editable={editable}
      />
    </Dialog>
  );
}

const styles = StyleSheet.create({
  stockRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
});
