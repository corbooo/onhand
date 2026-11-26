import { Pressable, StyleSheet, Text, View } from "react-native";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ListItemRowProps = {
  name: string;
  quantity: string;
  checked: boolean;
  divider?: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

export default function ListItemRow({
  name,
  quantity,
  checked,
  divider = false,
  disabled = false,
  onToggle,
  onEdit,
  onRemove,
}: ListItemRowProps) {
  return (
    <View style={[sharedStyles.row, sharedStyles.itemRow, divider && sharedStyles.itemDivider]}>
      <Pressable
        style={sharedStyles.iconTarget}
        onPress={onToggle}
        disabled={disabled}
        accessibilityRole="checkbox"
        accessibilityLabel={name}
        accessibilityState={{ checked, disabled }}
      >
        <View style={[styles.checkCircle, checked && styles.checkedCircle]}>
          {checked && <CheckmarkIcon width={12} height={12} color={colors.background} />}
        </View>
      </Pressable>

      <View style={sharedStyles.itemDetails}>
        <Text style={[sharedStyles.itemTitle, checked && styles.checked]}>{name}</Text>

        {!!quantity && <Text style={sharedStyles.subtitle}>{quantity}</Text>}
      </View>

      <View style={sharedStyles.row}>
        <DropdownMenu
          disabled={disabled}
          actions={[
            { label: "Edit", onPress: onEdit },
            { label: "Remove", onPress: onRemove, destructive: true },
          ]}
        />

        {!checked && <DragHandle />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  checked: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkedCircle: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
});
