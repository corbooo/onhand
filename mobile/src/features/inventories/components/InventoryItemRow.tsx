import { StyleSheet, Text, View } from "react-native";

import { CheckmarkIcon } from "@/icons";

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
  selected?: boolean;
  onOpen: () => void;
  onLongPress?: () => void;
};

export default function InventoryItemRow({
  name,
  quantity,
  unit,
  notes,
  lowStock,
  divider = false,
  reorderable = false,
  selected,
  onOpen,
  onLongPress,
}: InventoryItemRowProps) {
  const { colors, sharedStyles } = useTheme();
  const styles = useStyles();

  const { itemDensity, itemSize } = usePreferences();

  return (
    <View style={[sharedStyles.itemRow, itemRowDensity[itemDensity], divider && sharedStyles.itemDivider]}>
      <ItemRowBody onOpen={onOpen} onLongPress={onLongPress} reorderable={selected === undefined && reorderable}>
        {selected !== undefined && (
          <View style={[styles.selectionCircle, selected && styles.selected]}>
            {selected && <CheckmarkIcon width={12} height={12} color={colors.secondary} />}
          </View>
        )}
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
    selectionCircle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 1.5,
      borderColor: colors.muted,
      alignItems: "center",
      justifyContent: "center",
      marginRight: spacing.sm,
    },
    selected: { borderColor: colors.secondary, backgroundColor: colors.spaceSurface },
  }),
);
