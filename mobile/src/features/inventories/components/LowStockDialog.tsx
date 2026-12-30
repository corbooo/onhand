import { useRef } from "react";
import { Platform, Pressable, ScrollView, Text, View } from "react-native";

import { DialogCancel, DialogFrame } from "@/components/dialogs/Dialog";
import { ForwardIcon } from "@/icons";

import type { InventoryFolder, InventoryItem } from "@/features/inventories/types";

import { formatQuantity } from "@/features/items/utils";
import { useTheme } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type LowStockDialogProps = {
  visible: boolean;
  items: InventoryItem[];
  folders: InventoryFolder[];
  onSelect: (id: string) => void;
  onClose: () => void;
};

export default function LowStockDialog({ visible, items, folders, onSelect, onClose }: LowStockDialogProps) {
  const { colors, sharedStyles } = useTheme();
  const pendingItemId = useRef<string | null>(null);

  function selectItem(id: string) {
    if (Platform.OS === "ios") {
      pendingItemId.current = id;
      onClose();
    } else {
      onClose();
      onSelect(id);
    }
  }

  function handleDismiss() {
    const id = pendingItemId.current;
    pendingItemId.current = null;

    if (id) onSelect(id);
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
              <Pressable
                key={item.id}
                onPress={() => selectItem(item.id)}
                style={[sharedStyles.rowSmall, { paddingVertical: spacing.md }, index > 0 && sharedStyles.itemDivider]}
              >
                <View style={sharedStyles.itemDetails}>
                  <Text style={sharedStyles.itemTitle}>{item.name}</Text>

                  <Text style={sharedStyles.caption}>{folder?.name ?? "Inventory root"}</Text>
                </View>

                <View style={{ alignItems: "flex-end", maxWidth: "45%" }}>
                  <Text style={sharedStyles.dangerText}>{formatQuantity(item.quantity, item.unit)}</Text>

                  <Text style={sharedStyles.caption}>Threshold {formatQuantity(item.low_stock_threshold, item.unit)}</Text>
                </View>

                <ForwardIcon width={16} height={16} color={colors.muted} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}

      <View style={{ alignItems: "flex-end" }}>
        <DialogCancel label="Done" onClose={onClose} />
      </View>
    </DialogFrame>
  );
}
