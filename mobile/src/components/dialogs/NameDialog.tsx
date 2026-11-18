import { TextInput } from "react-native";

import Dialog from "@/components/dialogs/Dialog";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type NameDialogProps = {
  visible: boolean;
  title: string;
  value: string;
  confirmLabel: string;
  busy?: boolean;
  error?: string | null;
  onChangeText: (value: string) => void;
  onConfirm: () => void;
  onClose: () => void;
};

export default function NameDialog({
  visible,
  title,
  value,
  confirmLabel,
  busy = false,
  error = null,
  onChangeText,
  onConfirm,
  onClose,
}: NameDialogProps) {
  const canSubmit = value.trim().length > 0 && !busy;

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
      <TextInput
        style={[sharedStyles.input, { flex: 0 }]}
        placeholder="Name"
        placeholderTextColor={colors.muted}
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={() => {
          if (canSubmit) onConfirm();
        }}
        editable={!busy}
        maxLength={100}
        autoFocus
        selectTextOnFocus
      />
    </Dialog>
  );
}
