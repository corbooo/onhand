import { Text, TextInput, View } from "react-native";

import Dialog from "@/components/dialogs/Dialog";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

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

const fields = [
  { key: "name", label: "Item name", numeric: false, maxLength: 100 },
  { key: "quantity", label: "Quantity (optional)", numeric: true, maxLength: 50 },
  { key: "unit", label: "Unit (optional)", numeric: false, maxLength: 50 },
  {
    key: "lowStockThreshold",
    label: "Low-stock threshold (optional)",
    numeric: true,
    maxLength: 50,
  },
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
      {fields.map((field) => (
        <View key={field.key} style={{ gap: 8 }}>
          <Text style={sharedStyles.subtitle}>{field.label}</Text>

          <TextInput
            style={[sharedStyles.input, { flex: 0 }]}
            placeholderTextColor={colors.muted}
            value={draft[field.key]}
            onChangeText={(value) => onChange({ ...draft, [field.key]: value })}
            keyboardType={field.numeric ? "decimal-pad" : "default"}
            editable={!busy}
            maxLength={field.maxLength}
            autoFocus={field.key === "name"}
          />
        </View>
      ))}
    </Dialog>
  );
}
