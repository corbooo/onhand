import { useRef, useState } from "react";
import type { ReactNode } from "react";
import {
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import MoreIcon from "@/assets/icons/more.svg";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { fontSize, layout, radius, spacing } from "@/theme/tokens";

type MenuAction = {
  label: string;
  onPress: () => void;
  destructive?: boolean;
};

type DropdownMenuProps = {
  trigger?: ReactNode;
  actions: MenuAction[];
  disabled?: boolean;
};

type Anchor = {
  x: number;
  y: number;
  width: number;
  height: number;
};

const MENU_WIDTH = 180;
const ACTION_HEIGHT = layout.touchTarget;
const SCREEN_MARGIN = spacing.md;
const MENU_GAP = spacing.sm;
const MENU_PADDING = spacing.sm;

export default function DropdownMenu({
  trigger = <MoreIcon width={24} height={24} color={colors.muted} />,
  actions,
  disabled = false,
}: DropdownMenuProps) {
  const { width, height } = useWindowDimensions();

  const triggerRef = useRef<React.ComponentRef<typeof View>>(null);
  const pendingAction = useRef<(() => void) | null>(null);

  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const menuWidth = Math.min(MENU_WIDTH, width - SCREEN_MARGIN * 2);
  const menuHeight = actions.length * ACTION_HEIGHT + MENU_PADDING * 2 + 2;

  const left = anchor
    ? Math.max(
        SCREEN_MARGIN,
        Math.min(anchor.x + anchor.width - menuWidth, width - menuWidth - SCREEN_MARGIN),
      )
    : 0;

  const top = anchor
    ? anchor.y + anchor.height + MENU_GAP + menuHeight <= height - SCREEN_MARGIN
      ? anchor.y + anchor.height + MENU_GAP
      : Math.max(SCREEN_MARGIN, anchor.y - menuHeight - MENU_GAP)
    : 0;

  function openMenu() {
    triggerRef.current?.measureInWindow((x, y, width, height) => {
      setAnchor({ x, y, width, height });
    });
  }

  function selectAction(action: MenuAction) {
    if (Platform.OS === "ios") {
      pendingAction.current = action.onPress;
      setAnchor(null);
    } else {
      setAnchor(null);
      action.onPress();
    }
  }

  function handleDismiss() {
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  }

  return (
    <View ref={triggerRef} collapsable={false}>
      <Pressable
        style={sharedStyles.iconTarget}
        onPress={openMenu}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel="Open menu"
      >
        {trigger}
      </Pressable>

      <Modal
        visible={anchor !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setAnchor(null)}
        onDismiss={handleDismiss}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAnchor(null)} />

          {anchor && (
            <View style={[styles.menu, { left, top, width: menuWidth }]}>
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
          )}
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
  },
  menu: {
    position: "absolute",
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.lg,
    padding: MENU_PADDING,
    elevation: 8,
  },
  action: {
    height: ACTION_HEIGHT,
    justifyContent: "center",
    paddingHorizontal: spacing.sm,
    borderRadius: radius.sm,
  },
  actionText: {
    fontSize: fontSize.body,
    fontWeight: "500",
    color: colors.text,
  },
});
