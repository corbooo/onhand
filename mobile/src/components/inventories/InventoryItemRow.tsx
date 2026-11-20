import { StyleSheet, Text, View } from "react-native";

import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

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
    <View style={[sharedStyles.row, styles.item, divider && styles.itemDivider]}>
      <View style={{ flex: 1 }}>
        <Text style={styles.itemTitle}>{name}</Text>

        {quantity !== null && (
          <Text style={[sharedStyles.subtitle, styles.subtitle, lowStock && styles.lowStock]}>
            {quantity}
            {unit ? ` ${unit}` : ""}
          </Text>
        )}
      </View>

      {lowStock && <Text style={styles.lowStock}>Low stock</Text>}

      <DropdownMenu
        disabled={disabled}
        actions={[
          { label: "Edit", onPress: onEdit },
          { label: "Remove", onPress: onRemove, destructive: true },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    minHeight: 76,
    paddingVertical: 12,
    gap: 12,
  },
  itemDivider: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  itemTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: colors.text,
  },
  subtitle: {
    marginTop: 6,
  },
  lowStock: {
    color: colors.danger,
  },
});
