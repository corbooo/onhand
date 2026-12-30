import { Pressable, StyleSheet, Text, View } from "react-native";

import { CheckmarkIcon, RestoreIcon } from "@/icons";

import DragHandle from "@/components/ui/DragHandle";
import ItemQuantity from "@/features/items/components/ItemQuantity";

import { usePreferences } from "@/context/PreferencesContext";

import { colors } from "@/theme/colors";
import { sharedStyles } from "@/theme/styles";
import { itemRowDensity, spacing } from "@/theme/tokens";

type ListItemRowProps = {
  name: string;
  quantity: number | null;
  unit: string | null;
  notes: string | null;
  checked: boolean;
  savedForLater: boolean;
  divider?: boolean;
  toggleDisabled?: boolean;
  showDragHandle?: boolean;
  onToggle: () => void;
  onOpen: () => void;
};

export default function ListItemRow({
  name,
  quantity,
  unit,
  notes,
  checked,
  savedForLater,
  divider = false,
  toggleDisabled = false,
  showDragHandle = false,
  onToggle,
  onOpen,
}: ListItemRowProps) {
  const isActive = !checked && !savedForLater;
  const { itemDensity } = usePreferences();

  return (
    <View style={[sharedStyles.itemRow, itemRowDensity[itemDensity], divider && sharedStyles.itemDivider]}>
      <Pressable style={sharedStyles.iconTarget} onPress={onToggle} disabled={toggleDisabled}>
        {savedForLater ? (
          <RestoreIcon width={26} height={26} color={colors.muted} />
        ) : (
          <View style={[styles.checkCircle, checked && styles.checkedCircle]}>
            {checked && <CheckmarkIcon width={12} height={12} color={colors.secondary} />}
          </View>
        )}
      </Pressable>

      <Pressable style={styles.itemBody} onPress={onOpen}>
        <View style={sharedStyles.itemRowDetails}>
          <Text
            style={[sharedStyles.itemTitle, !isActive && styles.secondaryText, checked && styles.checkedText]}
            numberOfLines={itemDensity === "spaced" ? undefined : 2}
          >
            {name}
          </Text>

          {!!notes && itemDensity !== "compact" && (
            <Text style={sharedStyles.caption} numberOfLines={itemDensity === "standard" ? 1 : 2}>
              {notes}
            </Text>
          )}
        </View>

        <ItemQuantity quantity={quantity} unit={unit} />
      </Pressable>

      {isActive && showDragHandle && <DragHandle />}
    </View>
  );
}

const styles = StyleSheet.create({
  itemBody: { ...sharedStyles.row, flex: 1, minWidth: 0, alignSelf: "stretch", gap: spacing.xs },
  secondaryText: { color: colors.muted, fontWeight: "400" },
  checkedText: { textDecorationLine: "line-through" },
  checkCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: colors.muted,
    alignItems: "center",
    justifyContent: "center",
  },
  checkedCircle: { backgroundColor: colors.background, borderColor: colors.secondary },
});
