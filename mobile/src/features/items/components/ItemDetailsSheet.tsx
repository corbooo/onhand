import { useLayoutEffect, useMemo, useRef } from "react";
import { Animated, Modal, PanResponder, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { CloseIcon, EditIcon, InventoryIcon, ListIcon, TrashIcon } from "@/icons";
import type { DropdownAction } from "@/components/ui/DropdownMenu";
import type { Item } from "@/features/items/types";
import { formatQuantity } from "@/features/items/utils";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";

type ItemDetailsSheetProps = {
  item: Item | null;
  resourceType: "list" | "inventory";
  status?: string;
  statusColor?: string;
  details?: { label: string; value: string }[];
  actions: DropdownAction[];
  disabled?: boolean;
  onClose: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

export default function ItemDetailsSheet({
  item,
  resourceType,
  status,
  statusColor = colors.muted,
  details = [],
  actions,
  disabled = false,
  onClose,
  onEdit,
  onRemove,
}: ItemDetailsSheetProps) {
  const { bottom } = useSafeAreaInsets();
  const pendingAction = useRef<(() => void) | null>(null);
  const translateY = useRef(new Animated.Value(0)).current;
  const closeRef = useRef(onClose);
  const itemId = item?.id;

  useLayoutEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useLayoutEffect(() => {
    if (itemId) {
      translateY.stopAnimation();
      translateY.setValue(0);
    }
  }, [itemId, translateY]);

  const swipe = useMemo(() => {
    const reset = () => Animated.spring(translateY, { toValue: 0, useNativeDriver: Platform.OS !== "web", bounciness: 0 }).start();

    return PanResponder.create({
      onMoveShouldSetPanResponder: (_, { dx, dy }) => dy > 8 && dy > Math.abs(dx) * 1.2,
      onPanResponderGrant: () => translateY.stopAnimation(),
      onPanResponderMove: (_, { dy }) => translateY.setValue(Math.max(0, dy)),
      onPanResponderRelease: (_, { dy, vy }) => {
        if (dy > 96 || (dy > 24 && vy > 0.8)) {
          closeRef.current();
        } else {
          reset();
        }
      },
      onPanResponderTerminate: reset,
      onPanResponderTerminationRequest: () => true,
    });
  }, [translateY]);

  const quantity = item ? formatQuantity(item.quantity, item.unit) : "";
  const isList = resourceType === "list";
  const Icon = isList ? ListIcon : InventoryIcon;
  const color = isList ? colors.primary : colors.inventory;

  function selectAction(action: () => void) {
    if (disabled) return;

    if (Platform.OS === "ios") {
      pendingAction.current = action;
      onClose();
    } else {
      onClose();
      action();
    }
  }

  function handleDismiss() {
    const action = pendingAction.current;
    pendingAction.current = null;
    action?.();
  }

  return (
    <Modal visible={item !== null} transparent animationType="slide" onRequestClose={onClose} onDismiss={handleDismiss}>
      <View style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <Animated.View style={[styles.panel, { paddingBottom: Math.max(bottom, spacing.md), transform: [{ translateY }] }]}>
          <View {...swipe.panHandlers}>
            <View style={styles.gripArea}>
              <View style={styles.grip} />
            </View>
            <View style={styles.header}>
              <Icon width={24} height={24} color={color} />
              <Text style={styles.headerLabel}>{isList ? "List item" : "Inventory item"}</Text>
              <Pressable style={sharedStyles.iconTarget} onPress={onClose}>
                <CloseIcon width={20} height={20} color={colors.muted} />
              </Pressable>
            </View>
          </View>

          <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
            <View style={styles.details}>
              <Text style={sharedStyles.sectionTitle}>{item?.name}</Text>
              {status && <Text style={[sharedStyles.caption, { color: statusColor }]}>{status}</Text>}
            </View>

            {!!quantity && (
              <View style={styles.details}>
                <Text style={sharedStyles.sectionLabel}>Quantity</Text>
                <Text style={sharedStyles.itemTitle}>{quantity}</Text>
              </View>
            )}

            {details.map(({ label, value }) => (
              <View key={label} style={styles.details}>
                <Text style={sharedStyles.sectionLabel}>{label}</Text>
                <Text style={sharedStyles.itemTitle}>{value}</Text>
              </View>
            ))}

            {!!item?.notes && (
              <View style={styles.details}>
                <Text style={sharedStyles.sectionLabel}>Notes</Text>
                <Text style={sharedStyles.paragraph} selectable>
                  {item.notes}
                </Text>
              </View>
            )}

            {actions.length > 0 && (
              <View>
                <View style={sharedStyles.separator} />
                {actions.map((action) => {
                  const blocked = disabled || !!action.disabled;

                  return (
                    <Pressable
                      key={action.label}
                      style={[styles.action, blocked && sharedStyles.disabled]}
                      onPress={() => selectAction(action.onPress)}
                      disabled={blocked}
                    >
                      {action.icon}
                      <Text style={[sharedStyles.itemTitle, styles.actionLabel, action.color ? { color: action.color } : undefined]}>
                        {action.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            )}
          </ScrollView>

          <View style={sharedStyles.separator} />

          <View style={styles.footer}>
            <Pressable style={[styles.footerButton, disabled && sharedStyles.disabled]} onPress={() => selectAction(onEdit)} disabled={disabled}>
              <EditIcon width={20} height={20} color={color} />
              <Text style={[sharedStyles.itemTitle, { color }]}>Edit</Text>
            </Pressable>

            <Pressable style={[styles.footerButton, disabled && sharedStyles.disabled]} onPress={() => selectAction(onRemove)} disabled={disabled}>
              <TrashIcon width={20} height={20} color={colors.danger} />
              <Text style={sharedStyles.dangerText}>Remove</Text>
            </Pressable>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: "flex-end", alignItems: "center", backgroundColor: colors.overlay },
  panel: {
    ...sharedStyles.card,
    width: "100%",
    maxWidth: 560,
    maxHeight: "90%",
    paddingTop: spacing.sm,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    gap: spacing.sm,
  },
  gripArea: { ...sharedStyles.center, height: spacing.lg },
  grip: { width: 36, height: 4, borderRadius: 2, backgroundColor: colors.muted },
  header: { ...sharedStyles.row, gap: spacing.sm },
  headerLabel: { ...sharedStyles.sectionLabel, flex: 1 },
  content: { flexGrow: 0, flexShrink: 1 },
  contentInner: { gap: spacing.md },
  details: { gap: spacing.xs },
  action: { ...sharedStyles.row, minHeight: layout.touchTarget, gap: spacing.md },
  actionLabel: { flex: 1 },
  footer: { ...sharedStyles.row, gap: spacing.sm },
  footerButton: { ...sharedStyles.button, ...sharedStyles.outline, ...sharedStyles.row, justifyContent: "center", flex: 1, gap: spacing.sm },
});
