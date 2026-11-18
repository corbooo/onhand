import { Text, TextInput, View } from "react-native";

import Dialog from "@/components/dialogs/Dialog";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ItemDialogProps = {
  visible: boolean;
  title: string;
  name: string;
  quantity: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onChangeName: (value: string) => void;
  onChangeQuantity: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
};

export default function ItemDialog({
  visible,
  title,
  name,
  quantity,
  confirmLabel,
  busy = false,
  error = null,
  onChangeName,
  onChangeQuantity,
  onConfirm,
  onClose,
}: ItemDialogProps) {
  const canSubmit = name.trim().length > 0 && !busy;

  return (
    <Dialog
      visible={visible}
      title={title}
      confirmLabel={confirmLabel}
      busy={busy}
      error={error}
      confirmDisabled={!canSubmit}
      onConfirm={onConfirm}
      onClose={onClose}
    >
      <View style={{ gap: 8 }}>
        <Text style={sharedStyles.subtitle}>Item name</Text>

        <TextInput
          style={[sharedStyles.input, { flex: 0 }]}
          placeholder="Name"
          placeholderTextColor={colors.muted}
          value={name}
          onChangeText={onChangeName}
          editable={!busy}
          autoFocus
          maxLength={100}
        />
      </View>

      <View style={{ gap: 8 }}>
        <Text style={sharedStyles.subtitle}>Quantity (optional)</Text>

        <TextInput
          style={[sharedStyles.input, { flex: 0 }]}
          placeholder="Quantity"
          placeholderTextColor={colors.muted}
          value={quantity}
          onChangeText={onChangeQuantity}
          editable={!busy}
          maxLength={100}
        />
      </View>
    </Dialog>
  );
}
