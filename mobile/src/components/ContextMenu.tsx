import { useRef } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { DialogFrame } from "@/components/Dialog";

import { colors } from "@/theme/colors";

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
    <DialogFrame
      visible={visible}
      title={title}
      compact
      onClose={onClose}
      onDismiss={handleDismiss}
    >
      <View style={styles.divider} />

      {actions.map((action) => (
        <Pressable
          key={action.label}
          style={styles.action}
          onPress={() => selectAction(action)}
        >
          <Text
            style={[
              styles.actionText,
              action.destructive && { color: colors.danger },
            ]}
          >
            {action.label}
          </Text>
        </Pressable>
      ))}
    </DialogFrame>
  );
}

const styles = StyleSheet.create({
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
