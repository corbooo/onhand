import { useRef, useState } from "react";
import type { ReactNode } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";

import { MoreIcon } from "@/icons";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { fontSize, layout, radius, spacing } from "@/theme/tokens";

export type DropdownAction = { label: string; onPress: () => void; icon?: ReactNode; color?: string; destructive?: boolean; disabled?: boolean };
type DropdownMenuProps = { trigger?: ReactNode; compact?: boolean; actions: DropdownAction[]; disabled?: boolean };

type Anchor = { x: number; y: number; width: number; height: number };

const MENU_WIDTH = 240;
const ACTION_HEIGHT = layout.touchTarget;
const SCREEN_MARGIN = spacing.md;
const MENU_GAP = spacing.sm;
const MENU_PADDING = spacing.sm;

export default function DropdownMenu({ trigger, actions, disabled = false, compact = false }: DropdownMenuProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { width, height } = useWindowDimensions();

  const triggerRef = useRef<React.ComponentRef<typeof View>>(null);
  const pendingAction = useRef<(() => void) | null>(null);

  const [anchor, setAnchor] = useState<Anchor | null>(null);

  const menuWidth = Math.min(MENU_WIDTH, width - SCREEN_MARGIN * 2);
  const menuHeight = actions.length * ACTION_HEIGHT + MENU_PADDING * 2 + 2;

  const left = anchor ? Math.max(SCREEN_MARGIN, Math.min(anchor.x + anchor.width - menuWidth, width - menuWidth - SCREEN_MARGIN)) : 0;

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

  function selectAction(action: DropdownAction) {
    if (disabled || action.disabled) return;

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
      <Pressable hitSlop={compact ? 6 : undefined} style={[sharedStyles.iconTarget, compact && { width: 36 }]} onPress={openMenu} disabled={disabled}>
        {trigger ?? <MoreIcon width={22} height={22} color={colors.muted} />}
      </Pressable>

      <Modal visible={anchor !== null} transparent animationType="fade" onRequestClose={() => setAnchor(null)} onDismiss={handleDismiss}>
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setAnchor(null)} />

          {anchor && (
            <View style={[styles.menu, { left, top, width: menuWidth }]}>
              {actions.map((action) => (
                <Pressable
                  key={action.label}
                  disabled={disabled || action.disabled}
                  style={({ pressed }) => [styles.action, pressed && styles.pressed, (disabled || action.disabled) && sharedStyles.disabled]}
                  onPress={() => selectAction(action)}
                >
                  {action.icon}

                  <Text style={[styles.actionText, { color: action.destructive ? colors.danger : (action.color ?? colors.text) }]}>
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

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    overlay: { flex: 1 },
    menu: {
      position: "absolute",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: radius.lg,
      padding: MENU_PADDING,
      elevation: 8,
    },
    action: { ...sharedStyles.row, height: ACTION_HEIGHT, gap: spacing.md, paddingHorizontal: spacing.sm, borderRadius: radius.sm },
    actionText: { flex: 1, fontSize: fontSize.body, fontWeight: "500" },
    pressed: { backgroundColor: colors.border },
  }),
);
