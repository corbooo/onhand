import { StyleSheet, Text, View } from "react-native";
import Sortable from "react-native-sortables";

import DragIcon from "@/assets/icons/drag.svg";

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
    <View style={[sharedStyles.row, sharedStyles.itemRow, divider && sharedStyles.itemDivider]}>
      <View style={sharedStyles.itemDetails}>
        <Text style={sharedStyles.itemTitle}>{name}</Text>

        {quantity !== null && (
          <Text style={[sharedStyles.subtitle, lowStock && styles.lowStock]}>
            {quantity}
            {unit ? ` ${unit}` : ""}
            {lowStock ? " · Low stock" : ""}
          </Text>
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

        <Sortable.Handle>
          <View style={sharedStyles.iconTarget}>
            <DragIcon width={20} height={20} color={colors.muted} />
          </View>
        </Sortable.Handle>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  lowStock: {
    color: colors.danger,
  },
});
