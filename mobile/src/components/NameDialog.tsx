import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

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
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) {
          onClose();
        }
      }}
    >
      <View style={styles.overlay}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          disabled={busy}
          accessible={false}
        />

        <View style={styles.panel}>
          <Text style={styles.title}>{title}</Text>

          <TextInput
            style={[sharedStyles.input, styles.input]}
            placeholder="Name"
            placeholderTextColor={colors.muted}
            value={value}
            onChangeText={onChangeText}
            onSubmitEditing={() => {
              if (canSubmit) {
                onConfirm();
              }
            }}
            editable={!busy}
            maxLength={100}
            autoFocus
            selectTextOnFocus
          />

          {error && <Text style={styles.error}>{error}</Text>}

          <View style={styles.actions}>
            <Pressable onPress={onClose} disabled={busy} style={styles.button}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>

            <Pressable
              onPress={onConfirm}
              disabled={!canSubmit}
              style={[sharedStyles.primaryButton, styles.button, !canSubmit && { opacity: 0.4 }]}
            >
              <Text style={sharedStyles.primaryButtonText}>
                {busy ? "Saving..." : confirmLabel}
              </Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.overlay,
    padding: 24,
  },
  panel: {
    width: "100%",
    maxWidth: 380,
    padding: 24,
    gap: 20,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: colors.text,
  },
  input: {
    flex: 0,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: 12,
  },
  button: {
    paddingVertical: 12,
    paddingHorizontal: 20,
  },
  cancel: {
    color: colors.muted,
    fontWeight: "600",
  },
  error: {
    fontSize: 14,
    color: colors.danger,
  },
});
