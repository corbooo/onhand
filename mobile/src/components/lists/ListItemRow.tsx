import { Pressable, StyleSheet, Text, View } from "react-native";

import CheckmarkIcon from "@/assets/icons/checkmark.svg";

import DropdownMenu from "@/components/ui/DropdownMenu";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";

type ListItemRowProps = {
  name: string;
  quantity: string;
  purchased: boolean;
  divider?: boolean;
  disabled?: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onRemove: () => void;
}

export default function ListItemRow({
  name,
  quantity,
  purchased,
  divider = false,
  disabled = false,
  onToggle,
  onEdit,
  onRemove,
}: ListItemRowProps) {
  return (
    <View style={[sharedStyles.row, styles.item, divider && styles.itemDivider]}>
      <Pressable
        style={styles.checkButton}
        onPress={onToggle}
        disabled={disabled}
      >
        <View style={[styles.checkCircle, purchased && styles.purchasedCircle]}>
          {purchased && (
            <CheckmarkIcon width={12} height={12} color={colors.background} />
          )}
        </View>
      </Pressable>

      <View style={{ flex: 1 }}>
        <Text style={[styles.itemTitle, purchased && styles.purchased]}>
          {name}
        </Text>

        {!!quantity && (
          <Text style={[sharedStyles.subtitle, styles.subtitle]}>
            {quantity}
          </Text>
        )}
      </View>

      <DropdownMenu
        trigger={<Text style={styles.moreIcon}>⋮</Text>}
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
  purchased: {
    textDecorationLine: "line-through",
    color: colors.muted,
  },
  moreIcon: {
    fontSize: 24,
    color: colors.muted,
  },
  checkButton: {
    width: 40,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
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
  purchasedCircle: {
    backgroundColor: colors.secondary,
    borderColor: colors.secondary,
  },
});
