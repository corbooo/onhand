import { useRef } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type MenuAction = {
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

type ContextMenuProps = {
  visible: boolean;
  title: string;
  actions: MenuAction[];
  onClose: () => void;
};

export default function ContextMenu({ visible, title, actions, onClose }: ContextMenuProps) {
  const pendingAction = useRef<(() => void) | null>(null);

  function selectAction(action: MenuAction) {
    if (Platform.OS === "ios") {
      pendingAction.current = action.onPress;
      onClose();
    } else {
      onClose();
      action.onPress();
    }
  }

  function handleDismiss() {
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={handleDismiss}
    >
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[sharedStyles.card, styles.panel]}>
          <Text style={styles.title}>{title}</Text>

          <View style={styles.divider} />

          {actions.map((action) => (
            <Pressable
              key={action.label}
              style={styles.action}
              onPress={() => selectAction(action)}
            >
              <Text style={[styles.actionText, action.destructive && { color: colors.danger }]}>
                {action.label}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: colors.overlay,
    padding: 24,
  },
  panel: {
    width: "100%",
    maxWidth: 300,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.border,
  },
  title: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  action: {
    paddingVertical: 12,
  },
  actionText: {
    fontSize: 16,
    color: colors.text,
    fontWeight: "500",
  },
});
