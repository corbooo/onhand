import { Text, TextInput, View } from "react-native";

import Dialog from "@/components/dialogs/Dialog";

import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export type InventoryItemDraft = {
  name: string;
  quantity: string;
  unit: string;
  lowStockThreshold: string;
};

type InventoryItemDialogProps = {
  visible: boolean;
  title: string;
  draft: InventoryItemDraft;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onChange: (draft: InventoryItemDraft) => void;
  onConfirm: () => void;
  onClose: () => void;
};

const fieldRows = [
  [{ key: "name", label: "Item name", numeric: false, maxLength: 100 }],
  [
    { key: "quantity", label: "Quantity", numeric: true, maxLength: 50 },
    { key: "unit", label: "Unit", numeric: false, maxLength: 50 },
  ],
  [
    {
      key: "lowStockThreshold",
      label: "Low-stock threshold",
      numeric: true,
      maxLength: 50,
    },
  ],
] as const;

export default function InventoryItemDialog({
  visible,
  title,
  draft,
  confirmLabel,
  busy = false,
  error = null,
  onChange,
  onConfirm,
  onClose,
}: InventoryItemDialogProps) {
  return (
    <Dialog
      visible={visible}
      title={title}
      confirmLabel={confirmLabel}
      busy={busy}
      error={error}
      confirmDisabled={!draft.name.trim()}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <View style={{ gap: spacing.md }}>
        {fieldRows.map((row, index) => (
          <View key={row[0].key} style={sharedStyles.formField}>
            {index === 1 && (
              <>
                <View style={sharedStyles.separator} />
                <Text style={sharedStyles.subtitle}>Stock details (optional)</Text>
              </>
            )}

            <View style={{ flexDirection: "row", gap: spacing.sm }}>
              {row.map((field) => (
                <View key={field.key} style={[sharedStyles.itemDetails, sharedStyles.formField]}>
                  <Text style={sharedStyles.subtitle}>{field.label}</Text>

                  <TextInput
                    style={sharedStyles.input}
                    value={draft[field.key]}
                    onChangeText={(value) => onChange({ ...draft, [field.key]: value })}
                    keyboardType={field.numeric ? "decimal-pad" : "default"}
                    editable={!busy}
                    maxLength={field.maxLength}
                    autoFocus={field.key === "name"}
                  />
                </View>
              ))}
            </View>
          </View>
        ))}
      </View>
    </Dialog>
  );
}
