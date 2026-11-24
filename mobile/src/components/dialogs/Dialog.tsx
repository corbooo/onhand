import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, radius, spacing } from "@/theme/tokens";

type DialogFrameProps = {
  visible: boolean;
  title: string;
  children: ReactNode;
  busy?: boolean;
  onClose: () => void;
};

export function DialogFrame({ visible, title, children, busy = false, onClose }: DialogFrameProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} disabled={busy} />

        <View style={styles.panel}>
          <Text style={styles.title}>{title}</Text>

          {children}
        </View>
      </View>
    </Modal>
  );
}

type DialogProps = {
  visible: boolean;
  title: string;
  children: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  busy?: boolean;
  confirmDisabled?: boolean;
  error?: string | null;
  onConfirm?: () => void;
  onClose: () => void;
};

export default function Dialog({
  visible,
  title,
  children,
  confirmLabel = "OK",
  destructive = false,
  busy = false,
  confirmDisabled = false,
  error,
  onConfirm,
  onClose,
}: DialogProps) {
  const disabled = busy || confirmDisabled;

  return (
    <DialogFrame visible={visible} title={title} busy={busy} onClose={onClose}>
      {children}

      {error && <Text style={sharedStyles.errorText}>{error}</Text>}

      <View style={styles.actions}>
        {onConfirm && (
          <Pressable style={styles.button} onPress={onClose} disabled={busy}>
            <Text style={styles.cancel}>Cancel</Text>
          </Pressable>
        )}

        <Pressable
          style={[
            sharedStyles.primaryButton,
            styles.button,
            destructive && { backgroundColor: colors.danger },
            disabled && { opacity: 0.4 },
          ]}
          onPress={onConfirm ?? onClose}
          disabled={disabled}
        >
          <Text style={sharedStyles.primaryButtonText}>
            {busy ? "Please wait..." : confirmLabel}
          </Text>
        </Pressable>
      </View>
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.overlay,
    padding: spacing.lg,
  },
  panel: {
    width: "100%",
    maxWidth: 380,
    padding: 20,
    gap: spacing.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  title: {
    fontSize: fontSize.dialog,
    fontWeight: "700",
    color: colors.text,
  },
  actions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    alignItems: "center",
    gap: spacing.md,
  },
  button: {
    minHeight: layout.touchTarget,
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  cancel: {
    color: colors.muted,
    fontWeight: "600",
  },
});
