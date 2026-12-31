import { useLayoutEffect, useRef } from "react";
import { Modal, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { GestureDetector, GestureHandlerRootView, useNativeGesture, usePanGesture } from "react-native-gesture-handler";
import Animated, { useAnimatedScrollHandler, useAnimatedStyle, useSharedValue, withTiming } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { scheduleOnRN } from "react-native-worklets";

import type { DropdownAction } from "@/components/ui/DropdownMenu";
import type { Item } from "@/features/items/types";
import { formatQuantity } from "@/features/items/utils";
import { CloseIcon, EditIcon, InventoryIcon, ListIcon, TrashIcon } from "@/icons";
import { createThemedStyles, useTheme } from "@/theme/styles";
import { layout, radius, spacing } from "@/theme/tokens";
import type { ResourceType } from "@/types/resources";

type ItemDetailsSheetProps = {
  item: Item | null;
  resourceType: ResourceType;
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
  statusColor,
  details = [],
  actions,
  disabled = false,
  onClose,
  onEdit,
  onRemove,
}: ItemDetailsSheetProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { bottom } = useSafeAreaInsets();
  const pendingAction = useRef<(() => void) | null>(null);
  const translateY = useSharedValue(0);
  const scrollOffset = useSharedValue(0);
  const body = useSharedValue({ top: 0, bottom: 0 });
  const canPull = useSharedValue(false);

  useLayoutEffect(() => {
    if (item?.id == null) return;
    translateY.value = 0;
    scrollOffset.value = 0;
  }, [item?.id, translateY, scrollOffset]);

  const panelStyle = useAnimatedStyle(() => ({ transform: [{ translateY: translateY.value }] }));
  const handleScroll = useAnimatedScrollHandler((event) => {
    scrollOffset.value = event.contentOffset.y;
  });

  const scroll = useNativeGesture();
  const swipe = usePanGesture({
    simultaneousWith: scroll,
    activeOffsetY: 8,
    failOffsetY: -6,
    failOffsetX: [-24, 24],
    maxPointers: 1,
    onBegin: ({ y }) => {
      "worklet";
      // A drag starting inside scrolled notes belongs to the scroll view until release.
      canPull.value = y < body.value.top || y > body.value.bottom || scrollOffset.value <= 1;
    },
    onUpdate: ({ translationY }) => {
      "worklet";
      if (canPull.value) translateY.value = Math.max(0, translationY);
    },
    onDeactivate: ({ translationY, velocityY, canceled }) => {
      "worklet";
      if (!canPull.value) return;
      if (!canceled && (translationY > 72 || (translationY > 20 && velocityY > 700))) {
        scheduleOnRN(onClose);
      } else {
        translateY.value = withTiming(0, { duration: 160 });
      }
    },
  });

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
      <GestureHandlerRootView style={styles.overlay}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <GestureDetector gesture={swipe}>
          <Animated.View style={[styles.panel, panelStyle, { paddingBottom: Math.max(bottom, spacing.md) }]}>
            <View>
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

            <GestureDetector gesture={scroll}>
              <Animated.ScrollView
                style={styles.content}
                contentContainerStyle={styles.contentInner}
                bounces={false}
                overScrollMode="never"
                scrollEventThrottle={16}
                onScroll={handleScroll}
                onLayout={(event) => {
                  const { y, height } = event.nativeEvent.layout;
                  body.value = { top: y, bottom: y + height };
                }}
              >
                <View style={styles.details}>
                  <Text style={sharedStyles.sectionTitle}>{item?.name}</Text>
                  {status && <Text style={[sharedStyles.caption, { color: statusColor ?? colors.muted }]}>{status}</Text>}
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
              </Animated.ScrollView>
            </GestureDetector>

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
        </GestureDetector>
      </GestureHandlerRootView>
    </Modal>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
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
  }),
);
