import { StyleSheet, Text, View } from "react-native";

import { AddToListIcon, MoveIcon, RemoveIcon } from "@/icons";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";
import { deleteAction, editAction } from "@/components/ui/menuActions";
import ItemQuantity from "@/features/items/components/ItemQuantity";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type InventoryItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  lowStock: boolean;
  divider?: boolean;
  disabled?: boolean;
  onEdit: () => void;
  onMove?: () => void;
  onRemoveFromFolder?: () => void;
  onRemove: () => void;
  onRestock?: () => void;
};

export default function InventoryItemRow({
  name,
  quantity,
  unit,
  notes,
  lowStock,
  divider = false,
  disabled = false,
  onEdit,
  onMove,
  onRemoveFromFolder,
  onRemove,
  onRestock,
}: InventoryItemRowProps) {
  return (
    <View style={[sharedStyles.itemRow, divider && sharedStyles.itemDivider]}>
      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.itemTitle}>{name}</Text>

        {!!notes && <Text style={sharedStyles.caption}>{notes}</Text>}

        {lowStock && (
          <View style={styles.stockDetails}>
            <View style={styles.stockBadge}>
              <Text style={[sharedStyles.caption, styles.lowStock]}>Low stock</Text>
            </View>
          </View>
        )}
      </View>

      <ItemQuantity quantity={quantity} unit={unit} />

      <View style={sharedStyles.row}>
        <DropdownMenu
          disabled={disabled}
          actions={[
            editAction(onEdit),
            ...(onRestock
              ? [
                  {
                    label: "Add to list",
                    icon: <AddToListIcon width={20} height={20} color={colors.primary} />,
                    onPress: onRestock,
                  },
                ]
              : []),
            ...(onMove
              ? [
                  {
                    label: "Move to...",
                    icon: <MoveIcon width={20} height={20} color={colors.folder} />,
                    color: colors.folder,
                    onPress: onMove,
                  },
                ]
              : []),
            ...(onRemoveFromFolder
              ? [
                  {
                    label: "Remove from folder",
                    icon: <RemoveIcon width={20} height={20} color={colors.folder} />,
                    color: colors.folder,
                    onPress: onRemoveFromFolder,
                  },
                ]
              : []),
            deleteAction(onRemove, "Remove"),
          ]}
        />

        <DragHandle />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stockDetails: {
    ...sharedStyles.row,
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  stockBadge: {
    backgroundColor: colors.dangerSurface,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: radius.sm,
  },
  lowStock: {
    color: colors.danger,
  },
});
