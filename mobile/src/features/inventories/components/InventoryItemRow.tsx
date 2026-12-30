import { Pressable, StyleSheet, Text, View } from "react-native";

import DragHandle from "@/components/ui/DragHandle";
import ItemQuantity from "@/features/items/components/ItemQuantity";

import { usePreferences } from "@/context/PreferencesContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { itemRowDensity, radius, spacing } from "@/theme/tokens";

type InventoryItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  lowStock: boolean;
  divider?: boolean;
  showDragHandle?: boolean;
  onOpen: () => void;
};

export default function InventoryItemRow({
  name,
  quantity,
  unit,
  notes,
  lowStock,
  divider = false,
  showDragHandle = false,
  onOpen,
}: InventoryItemRowProps) {
  const { itemDensity } = usePreferences();

  return (
    <View style={[sharedStyles.itemRow, itemRowDensity[itemDensity], divider && sharedStyles.itemDivider]}>
      <Pressable style={styles.itemBody} onPress={onOpen}>
        <View style={sharedStyles.itemRowDetails}>
          <Text style={sharedStyles.itemTitle} numberOfLines={itemDensity === "spaced" ? undefined : 2}>
            {name}
          </Text>

          {!!notes && itemDensity !== "compact" && (
            <Text style={sharedStyles.caption} numberOfLines={itemDensity === "standard" ? 1 : 2}>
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
      </Pressable>

      {showDragHandle && <DragHandle />}
    </View>
  );
}

const styles = StyleSheet.create({
  itemBody: { ...sharedStyles.row, flex: 1, minWidth: 0, alignSelf: "stretch", gap: spacing.xs },
  stockDetails: { ...sharedStyles.row, flexWrap: "wrap", gap: spacing.sm },
  stockBadge: { backgroundColor: colors.dangerSurface, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs, borderRadius: radius.sm },
  lowStock: { color: colors.danger },
});
