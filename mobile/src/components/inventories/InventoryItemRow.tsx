import { StyleSheet, Text, View } from "react-native";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type InventoryItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  lowStock: boolean;
  divider?: boolean;
};

export default function InventoryItemRow({
  name,
  quantity,
  unit,
  lowStock,
  divider = false,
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
    </View>
  );
}

const styles = StyleSheet.create({
  item: {
    minHeight: 64,
    paddingVertical: 8,
    gap: 8,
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
    marginTop: 4,
  },
  lowStock: {
    color: colors.danger,
  },
});
