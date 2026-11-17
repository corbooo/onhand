import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type DialogFrameProps = {
  visible: boolean;
  title: string;
  children: ReactNode;
  busy?: boolean;
  compact?: boolean;
  onClose: () => void;
  onDismiss?: () => void;
}

export function DialogFrame({
  visible,
  title,
  children,
  busy = false,
  compact = false,
  onClose,
  onDismiss,
}: DialogFrameProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onDismiss={onDismiss}
      onRequestClose={() => {
        if (!busy) onClose();
      }}
    >
      <View style={styles.overlay}>
        <Pressable 
        style={StyleSheet.absoluteFill}
        onPress={onClose}
        disabled={busy}
        />

        <View style={[styles.panel, compact && styles.compactPanel]}>
          <Text style={[styles.title, compact && styles.compactTitle]}>
            {title}
          </Text>

          {children}
        </View>
      </View>
    </Modal>
  )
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
    <DialogFrame
      visible={visible}
      title={title}
      busy={busy}
      onClose={onClose}
    >
      {children}

      {error && <Text style={styles.error}>{error}</Text>}

      <View style={styles.actions}>
        {onConfirm && (
          <Pressable
            style={styles.button}
            onPress={onClose}
            disabled={busy}
          >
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
  error: {
    fontSize: 14,
    color: colors.danger,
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
  compactPanel: {
    maxWidth: 300,
    padding: 20,
    gap: 8,
    borderRadius: 16,
  },
  compactTitle: {
    fontSize: 18,
    fontWeight: "600",
  },
});
