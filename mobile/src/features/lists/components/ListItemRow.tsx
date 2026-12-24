import { Pressable, StyleSheet, Text, View } from "react-native";

import { AddToInventoryIcon, CheckmarkIcon, RestoreIcon, SavedIcon } from "@/icons";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";
import { deleteAction, editAction } from "@/components/ui/menuActions";
import ItemQuantity from "@/features/items/components/ItemQuantity";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ListItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  checked: boolean;
  savedForLater: boolean;
  divider?: boolean;
  toggleDisabled?: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onSaveForLater: () => void;
  onEdit: () => void;
  onRemove: () => void;
  onTransfer?: () => void;
};

export default function ListItemRow({
  name,
  quantity,
  unit,
  notes,
  checked,
  savedForLater,
  divider = false,
  disabled = false,
  toggleDisabled = false,
  onToggle,
  onSaveForLater,
  onEdit,
  onRemove,
  onTransfer,
}: ListItemRowProps) {
  const isActive = !checked && !savedForLater;

  return (
    <View style={[sharedStyles.itemRow, !isActive && styles.secondaryRow, divider && sharedStyles.itemDivider]}>
      <Pressable style={sharedStyles.iconTarget} onPress={onToggle} disabled={toggleDisabled}>
        {savedForLater ? (
          <RestoreIcon width={26} height={26} color={colors.muted} />
        ) : (
          <View style={[styles.checkCircle, checked && styles.checkedCircle]}>
            {checked && <CheckmarkIcon width={12} height={12} color={colors.secondary} />}
          </View>
        )}
      </Pressable>

      <View style={sharedStyles.itemDetails}>
        <Text style={[sharedStyles.itemTitle, !isActive && styles.secondaryText, checked && styles.checkedText]}>
          {name}
        </Text>

        {!!notes && <Text style={sharedStyles.caption}>{notes}</Text>}
      </View>

      <ItemQuantity quantity={quantity} unit={unit} />

      <View style={sharedStyles.row}>
        <DropdownMenu
          disabled={disabled}
          actions={[
            editAction(onEdit),
            ...(isActive
              ? [
                  {
                    label: "Save for later",
                    icon: <SavedIcon width={20} height={20} color={colors.muted} />,
                    onPress: onSaveForLater,
                  },
                ]
              : []),
            deleteAction(onRemove, "Remove"),
            ...(checked && onTransfer
              ? [
                  {
                    label: "Add to inventory",
                    icon: <AddToInventoryIcon width={20} height={20} color={colors.inventory} />,
                    onPress: onTransfer,
                  },
                ]
              : []),
          ]}
        />

        {isActive && <DragHandle />}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  secondaryText: {
    color: colors.muted,
    fontWeight: "400",
  },
  checkedText: {
    textDecorationLine: "line-through",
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
    backgroundColor: colors.background,
    borderColor: colors.secondary,
  },
  secondaryRow: {
    minHeight: 56,
    paddingVertical: spacing.xs,
  },
});
