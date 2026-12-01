import { StyleSheet, Text, View } from "react-native";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { radius, spacing } from "@/theme/tokens";

type InventoryItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  lowStock: boolean;
  divider?: boolean;
  disabled?: boolean;
  onEdit: () => void;
  onRemove: () => void;
};

export default function InventoryItemRow({
  name,
  quantity,
  unit,
  lowStock,
  divider = false,
  disabled = false,
  onEdit,
  onRemove,
}: InventoryItemRowProps) {
  return (
    <View style={[sharedStyles.row, sharedStyles.itemRow, divider && sharedStyles.itemDivider]}>
      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.itemTitle}>{name}</Text>

        {quantity !== null && (
          <View style={styles.stockDetails}>
            <Text style={sharedStyles.caption}>
              {quantity}
              {unit ? ` ${unit}` : ""}
            </Text>

            {lowStock && (
              <View style={styles.stockBadge}>
                <Text style={[sharedStyles.caption, styles.lowStock]}>
                  Low stock
                </Text>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={sharedStyles.row}>
        <DropdownMenu
          disabled={disabled}
          actions={[
            { label: "Edit", onPress: onEdit },
            { label: "Remove", onPress: onRemove, destructive: true },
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