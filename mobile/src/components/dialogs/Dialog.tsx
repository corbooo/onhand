import type { ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import Animated, { LinearTransition } from "react-native-reanimated";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export type DialogBaseProps = {
  visible: boolean;
  title: string;
  busy?: boolean;
  disabled?: boolean;
  error?: string | null;
  onClose: () => void;
};

export type FormDialogProps = DialogBaseProps & {
  confirmLabel: string;
  onConfirm: () => void;
};

export type DialogProps = DialogBaseProps & {
  children: ReactNode;
  confirmLabel?: string;
  destructive?: boolean;
  confirmDisabled?: boolean;
  onConfirm?: () => void;
};

type DialogFrameProps = Pick<DialogBaseProps, "visible" | "title" | "busy" | "onClose"> & {
  children: ReactNode;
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

        <Animated.View style={styles.panel} layout={LinearTransition.duration(200)}>
          <Text style={sharedStyles.sectionTitle}>{title}</Text>
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

export function DialogCancel({ busy = false, onClose }: Pick<DialogBaseProps, "busy" | "onClose">) {
  return (
    <Pressable
      style={[sharedStyles.button, styles.button, busy && sharedStyles.disabled]}
      onPress={onClose}
      disabled={busy}
    >
      <Text style={styles.cancelText}>Cancel</Text>
    </Pressable>
  );
}

export default function Dialog({
  visible,
  title,
  children,
  confirmLabel = "OK",
  destructive = false,
  busy = false,
  disabled = false,
  confirmDisabled = false,
  error,
  onConfirm,
  onClose,
}: DialogProps) {
  const blocked = busy || (!!onConfirm && (disabled || confirmDisabled));

  return (
    <DialogFrame visible={visible} title={title} busy={busy} onClose={onClose}>
      {children}

      {error && <Text style={sharedStyles.errorText}>{error}</Text>}

      {disabled && !busy && onConfirm && !error && (
        <Text style={sharedStyles.caption}>Changes are temporarily unavailable.</Text>
      )}

      <View style={styles.actions}>
        {onConfirm && <DialogCancel busy={busy} onClose={onClose} />}

        <Pressable
          style={[
            sharedStyles.primaryButton,
            styles.button,
            destructive && styles.destructive,
            blocked && sharedStyles.disabled,
          ]}
          onPress={onConfirm ?? onClose}
          disabled={blocked}
        >
          <Text style={sharedStyles.primaryButtonText}>{busy ? "Please wait..." : confirmLabel}</Text>
        </Pressable>
      </View>
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...sharedStyles.center,
    flex: 1,
    backgroundColor: colors.overlay,
    padding: spacing.md,
  },
  panel: {
    ...sharedStyles.outlinedCard,
    width: "100%",
    maxWidth: 380,
    gap: spacing.md,
  },
  actions: {
    ...sharedStyles.row,
    justifyContent: "flex-end",
    gap: spacing.sm,
  },
  button: {
    paddingVertical: spacing.sm,
  },
  cancelText: {
    ...sharedStyles.itemTitle,
    color: colors.muted,
  },
  destructive: {
    backgroundColor: colors.danger,
  },
});
