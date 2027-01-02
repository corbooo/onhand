import { useRef } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";

import { DialogCancel, DialogFrame } from "@/components/dialogs/Dialog";
import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";
import { formatQuantity } from "@/features/items/utils";
import { ForwardIcon } from "@/icons";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type LowStockDialogProps = {
  visible: boolean;
  items: InventoryItem[];
  folders: InventoryFolder[];
  disabled: boolean;
  hasLinkedList: boolean;
  onLinkList: () => void;
  onRestock: (item: InventoryItem) => void;
  onSelect: (id: string) => void;
  onClose: () => void;
};

export default function LowStockDialog({
  visible,
  items,
  folders,
  disabled,
  hasLinkedList,
  onLinkList,
  onRestock,
  onSelect,
  onClose,
}: LowStockDialogProps) {
  const { colors, sharedStyles } = useTheme();

  const pendingAction = useRef<(() => void) | null>(null);

  function closeThen(action: () => void) {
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
    <DialogFrame visible={visible} title={`Low stock (${items.length})`} onClose={onClose} onDismiss={handleDismiss}>
      {items.length === 0 ? (
        <Text style={sharedStyles.paragraph}>No items are currently low on stock.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 300 }}>
          {items.map((item, index) => {
            const folder = folders.find((folder) => folder.id === item.folder_id);

            return (
              <View key={item.id} style={index > 0 && sharedStyles.itemDivider}>
                <Pressable
                  onPress={() => closeThen(() => onSelect(item.id))}
                  style={[sharedStyles.rowSmall, { minHeight: 48, paddingVertical: spacing.sm }]}
                >
                  <View style={sharedStyles.itemDetails}>
                    <Text style={sharedStyles.itemTitle}>{item.name}</Text>

                    {!!folder && <Text style={sharedStyles.caption}>{folder.name}</Text>}
                  </View>

                  <View style={{ alignItems: "flex-end", maxWidth: "45%" }}>
                    <Text style={sharedStyles.dangerText}>{formatQuantity(item.quantity, item.unit)} left</Text>

                    <Text style={sharedStyles.caption}>Threshold {formatQuantity(item.low_stock_threshold, item.unit)}</Text>
                  </View>

                  <ForwardIcon width={16} height={16} color={colors.muted} />
                </Pressable>

                {hasLinkedList && (
                  <Pressable
                    disabled={disabled}
                    onPress={() => closeThen(() => onRestock(item))}
                    style={({ pressed }) => [
                      { minHeight: 48, alignSelf: "flex-start", justifyContent: "center", opacity: pressed ? 0.6 : 1 },
                      disabled && sharedStyles.disabled,
                    ]}
                  >
                    <Text style={sharedStyles.actionText}>+ Add to list</Text>
                  </Pressable>
                )}
              </View>
            );
          })}
        </ScrollView>
      )}

      <View style={[sharedStyles.rowBetween, hasLinkedList && { justifyContent: "flex-end" }]}>
        {!hasLinkedList && (
          <Pressable
            disabled={disabled}
            onPress={() => closeThen(onLinkList)}
            style={[{ minHeight: 48, justifyContent: "center" }, disabled && sharedStyles.disabled]}
          >
            <Text style={sharedStyles.actionText}>Link a list</Text>
          </Pressable>
        )}

        <DialogCancel label="Done" onClose={onClose} />
      </View>
    </DialogFrame>
  );
}
