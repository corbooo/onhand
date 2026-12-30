import { StyleSheet, Text, View } from "react-native";

import ItemRowBody from "@/features/items/components/ItemRowBody";
import ItemQuantity from "@/features/items/components/ItemQuantity";

import { usePreferences } from "@/context/PreferencesContext";

import { createThemedStyles, useTheme } from "@/theme/styles";
import { itemRowDensity, radius, spacing } from "@/theme/tokens";

type InventoryItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  lowStock: boolean;
  divider?: boolean;
  reorderable?: boolean;
  onOpen: () => void;
};

export default function InventoryItemRow({
  name,
  quantity,
  unit,
  notes,
  lowStock,
  divider = false,
  reorderable = false,
  onOpen,
}: InventoryItemRowProps) {
  const { sharedStyles } = useTheme();
  const styles = useStyles();

  const { itemDensity, itemSize } = usePreferences();

  return (
    <View style={[sharedStyles.itemRow, itemRowDensity[itemDensity], divider && sharedStyles.itemDivider]}>
      <ItemRowBody onOpen={onOpen} reorderable={reorderable}>
        <View style={sharedStyles.itemRowDetails}>
          <Text style={[sharedStyles.itemTitle, { fontSize: itemSize }]} numberOfLines={itemDensity === "spaced" ? undefined : 2}>
            {name}
          </Text>

          {!!notes && itemDensity !== "compact" && (
            <Text style={[sharedStyles.caption, { fontSize: itemSize - 3 }]} numberOfLines={itemDensity === "standard" ? 1 : 2}>
              {notes}
            </Text>
          )}

          {lowStock && (
            <View style={styles.stockDetails}>
              <View style={styles.stockBadge}>
                <Text style={[sharedStyles.caption, styles.lowStock]}>Low stock</Text>
              </View>
            </View>
          )}
        </View>

        <ItemQuantity quantity={quantity} unit={unit} />
      </ItemRowBody>
    </View>
  );
}

const useStyles = createThemedStyles(({ colors, sharedStyles }) =>
  StyleSheet.create({
    stockDetails: { ...sharedStyles.row, flexWrap: "wrap", gap: spacing.sm },
    stockBadge: { backgroundColor: colors.dangerSurface, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm },
    lowStock: { color: colors.danger },
  }),
);
