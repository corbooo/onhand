import { Pressable, StyleSheet, Text, View } from "react-native";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";
import RestoreIcon from "@/assets/icons/restore.svg";

import DragHandle from "@/components/ui/DragHandle";
import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { spacing } from "@/theme/tokens";

type ListItemRowProps = {
  name: string;
  quantity: string;
  checked: boolean;
  savedForLater: boolean;
  divider?: boolean;
  toggleDisabled?: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onSaveForLater: () => void;
  onEdit: () => void;
  onRemove: () => void;
};

export default function ListItemRow({
  name,
  quantity,
  checked,
  savedForLater,
  divider = false,
  disabled = false,
  toggleDisabled = false,
  onToggle,
  onSaveForLater,
  onEdit,
  onRemove,
}: ListItemRowProps) {
  const isActive = !checked && !savedForLater;

  return (
    <View
      style={[
        sharedStyles.row,
        sharedStyles.itemRow,
        (checked || savedForLater) && styles.secondaryRow,
        divider && sharedStyles.itemDivider,
      ]}
    >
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
        <Text
          style={[
            sharedStyles.itemTitle,
            !isActive && styles.secondaryText,
            checked && styles.checkedText,
          ]}
        >
          {name}
        </Text>

        {!!quantity && <Text style={sharedStyles.caption}>{quantity}</Text>}
      </View>

      <View style={sharedStyles.row}>
        <DropdownMenu
          disabled={disabled}
          actions={[
            { label: "Edit", onPress: onEdit },
            ...(!checked && !savedForLater
              ? [{ label: "Save for later", onPress: onSaveForLater }]
              : []),
            { label: "Remove", onPress: onRemove, destructive: true },
          ]}
        />

        {!checked && !savedForLater && <DragHandle />}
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
