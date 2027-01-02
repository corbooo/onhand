import type { ReactNode } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

export type DialogBaseProps = { visible: boolean; title: string; busy?: boolean; disabled?: boolean; error?: string | null; onClose: () => void };

export type FormDialogProps = DialogBaseProps & { confirmLabel: string; onConfirm: () => void };

export type DialogProps = DialogBaseProps & {
  children: ReactNode;
  titleAction?: ReactNode;
  form?: boolean | "list";
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  confirmDisabled?: boolean;
  onConfirm?: () => void;
};

type DialogFrameProps = Pick<DialogBaseProps, "visible" | "title" | "busy" | "onClose"> & {
  children: ReactNode;
  titleAction?: ReactNode;
  form?: boolean;
  onDismiss?: () => void;
};

export function DialogFrame({ visible, title, titleAction, children, form = false, busy = false, onClose, onDismiss }: DialogFrameProps) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={() => {
        if (!busy) onClose();
      }}
      onDismiss={onDismiss}
    >
      <KeyboardAvoidingView enabled={form && Platform.OS === "ios"} behavior="padding" style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} disabled={busy} />

        <View style={[styles.panel, form && styles.formPanel]}>
          {titleAction ? (
            <View style={sharedStyles.rowBetween}>
              <Text style={[sharedStyles.sectionTitle, { flexShrink: 1 }]}>{title}</Text>
              {titleAction}
            </View>
          ) : (
            <Text style={sharedStyles.sectionTitle}>{title}</Text>
          )}
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function DialogCancel({ busy = false, onClose, label = "Cancel" }: Pick<DialogBaseProps, "busy" | "onClose"> & { label?: string }) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  return (
    <Pressable style={[sharedStyles.button, styles.button, busy && sharedStyles.disabled]} onPress={onClose} disabled={busy}>
      <Text style={styles.cancelText}>{label}</Text>
    </Pressable>
  );
}

export default function Dialog({
  visible,
  title,
  titleAction,
  children,
  form = false,
  confirmLabel = "OK",
  cancelLabel = "Cancel",
  destructive = false,
  busy = false,
  disabled = false,
  confirmDisabled = false,
  error,
  onConfirm,
  onClose,
}: DialogProps) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  const blocked = busy || (!!onConfirm && (disabled || confirmDisabled));

  const fields = (
    <>
      {children}

      {error && <Text style={sharedStyles.errorText}>{error}</Text>}

      {disabled && !busy && onConfirm && !error && <Text style={sharedStyles.caption}>Changes are temporarily unavailable.</Text>}
    </>
  );
  return (
    <DialogFrame visible={visible} title={title} titleAction={titleAction} busy={busy} onClose={onClose} form={!!form}>
      {form === true ? (
        <ScrollView style={styles.scroller} contentContainerStyle={styles.fields} keyboardShouldPersistTaps="handled" nestedScrollEnabled>
          {fields}
        </ScrollView>
      ) : (
        fields
      )}
      <View style={styles.actions}>
        {onConfirm && <DialogCancel busy={busy} onClose={onClose} label={cancelLabel} />}

        <Pressable
          style={[sharedStyles.primaryButton, styles.button, destructive && styles.destructive, blocked && sharedStyles.disabled]}
          onPress={onConfirm ?? onClose}
          disabled={blocked}
        >
          <Text style={sharedStyles.primaryButtonText}>{busy ? "Please wait..." : confirmLabel}</Text>
        </Pressable>
      </View>
    </DialogFrame>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    overlay: { ...sharedStyles.center, flex: 1, backgroundColor: colors.overlay, padding: spacing.md },
    formPanel: { maxHeight: "100%", flexShrink: 1 },
    scroller: { flexGrow: 0, flexShrink: 1 },
    fields: { gap: spacing.md },
    panel: { ...sharedStyles.outlinedCard, width: "100%", maxWidth: 380, gap: spacing.md },
    actions: { ...sharedStyles.row, justifyContent: "flex-end", gap: spacing.sm },
    button: { paddingVertical: spacing.sm },
    cancelText: { ...sharedStyles.itemTitle, color: colors.muted },
    destructive: { backgroundColor: colors.danger },
  }),
);
